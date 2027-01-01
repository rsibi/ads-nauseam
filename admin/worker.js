// Ads Nauseam admin: review tips, and edit what's on the site.
//
// Two locks: Cloudflare Access sits in front of this whole Worker, and guard()
// below also checks that the signed-in email is ADMIN_EMAIL. With either one
// missing, everything answers 403.
//
// Tips live in the private R2 bucket: pending/ (new), done/ (published), binned/.
// Publishing and editing commit files to GitHub, which rebuilds the public site.
import page from './page.html';
import anton from '../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2';
import sans400 from '../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-400-normal.woff2';
import sans800 from '../node_modules/@fontsource/libre-franklin/files/libre-franklin-latin-800-normal.woff2';
import serif from '../node_modules/@fontsource/libre-caslon-text/files/libre-caslon-text-latin-400-normal.woff2';
import { parseDocument, Document } from 'yaml';

const FONTS = { '/fonts/anton.woff2': anton, '/fonts/sans400.woff2': sans400, '/fonts/sans800.woff2': sans800, '/fonts/serif.woff2': serif };
const PROBLEMS = ['typo', 'screen-out', 'damaged', 'outdated', 'other'];
const STEPS = ['reported', 'notified', 'acknowledged', 'fixed'];
const DIRS = { fix: 'src/content/fixes', ad: 'src/content/ads' };
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const MAX_PHOTO = 8 * 1024 * 1024;
const MAX_MORE = 12; // extra photos on one Fix-it post

/** An error whose message is safe and useful to show on the page. */
class Problem extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const json = (data, status = 200) => Response.json(data, { status });

// ---------- Who's asking ----------

async function guard(request, env, ctx) {
  const allowed = (env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  if (!allowed || !ctx.access) return false;
  const identity = await ctx.access.getIdentity();
  return (identity?.email ?? '').toLowerCase() === allowed;
}

// ---------- GitHub ----------

async function gh(env, path, body, method = body ? 'POST' : 'GET') {
  const res = await fetch(`${env.GITHUB_API ?? 'https://api.github.com'}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ads-nauseam-admin',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  if (res.ok) return res.json();
  console.error('GitHub', method, path, res.status, await res.text());
  if (res.status === 401) throw new Problem('GitHub turned down the token. It may have expired: make a new one and update GITHUB_TOKEN.', 502);
  if (res.status === 403 || res.status === 404) throw new Problem('The GitHub token can’t reach the repository. Check that it has Contents: read and write.', 502);
  const err = new Problem('GitHub didn’t accept the change. Nothing was saved.', 502);
  err.github = res.status;
  throw err;
}

/** Every ad and fix file on the site, in one request. */
async function readContent(env) {
  const [owner, name] = env.GITHUB_REPO.split('/');
  const dir = '... on Tree { entries { name object { ... on Blob { oid text } } } }';
  const { data, errors } = await gh(env, '/graphql', {
    query: `query($owner: String!, $name: String!, $fix: String!, $ad: String!) {
      repository(owner: $owner, name: $name) { fix: object(expression: $fix) { ${dir} } ad: object(expression: $ad) { ${dir} } } }`,
    variables: { owner, name, fix: `${env.GITHUB_BRANCH}:${DIRS.fix}`, ad: `${env.GITHUB_BRANCH}:${DIRS.ad}` },
  });
  if (errors || !data?.repository) {
    console.error('GitHub graphql', JSON.stringify(errors));
    throw new Problem('The GitHub token can’t read the repository. Check GITHUB_TOKEN.', 502);
  }
  const read = (kind) => (data.repository[kind]?.entries ?? [])
    .filter((e) => e.name.endsWith('.md') && e.object?.text != null)
    .map((e) => ({ kind, id: e.name.slice(0, -3), version: e.object.oid, text: e.object.text }));
  return [...read('fix'), ...read('ad')];
}

/** Commit several files at once, so the site rebuilds once. content null deletes the file. */
async function commit(env, message, files) {
  const repo = `/repos/${env.GITHUB_REPO}/git`;
  const tree = [];
  for (const f of files) {
    const entry = { path: f.path, mode: '100644', type: 'blob' };
    if (f.base64) entry.sha = (await gh(env, `${repo}/blobs`, { content: f.base64, encoding: 'base64' })).sha;
    else if (f.text === null) entry.sha = null;
    else entry.content = f.text;
    tree.push(entry);
  }
  for (let attempt = 0; ; attempt++) {
    const head = (await gh(env, `${repo}/ref/heads/${env.GITHUB_BRANCH}`)).object.sha;
    const base = (await gh(env, `${repo}/commits/${head}`)).tree.sha;
    const next = await gh(env, `${repo}/trees`, { base_tree: base, tree });
    const made = await gh(env, `${repo}/commits`, { message, tree: next.sha, parents: [head] });
    try {
      // Never forced: if something else landed first, build on top of that instead.
      await gh(env, `${repo}/refs/heads/${env.GITHUB_BRANCH}`, { sha: made.sha, force: false }, 'PATCH');
      return;
    } catch (e) {
      if (attempt >= 2 || (e.github !== 422 && e.github !== 409)) throw e;
    }
  }
}

// ---------- Content files ----------

function split(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n[\s\S]*)?$/);
  if (!m) throw new Problem('That file isn’t in the expected format. Edit it on GitHub instead.', 422);
  return { doc: parseDocument(m[1]), rest: m[2] ?? '\n' };
}
const join = (doc, rest) => `---\n${doc.toString({ lineWidth: 0 }).trimEnd()}\n---${rest}`;

const str = (v, max) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');
function need(v, max, what) {
  const s = str(v, max);
  if (!s) throw new Problem(`${what} is missing.`);
  return s;
}

/** Check the form and turn it into frontmatter. undefined means "leave this line out". */
function clean(kind, d) {
  const title = need(d.title, 200, 'The headline');
  const location = need(d.location, 200, 'The location');
  const mediaOwner = str(d.mediaOwner, 120) || 'Unknown';
  const by = str(d.by, 80) || 'Anonymous';
  if (kind === 'fix') {
    if (!PROBLEMS.includes(d.problem)) throw new Problem('Pick what the problem is.');
    const out = { title, problem: d.problem, location, mediaOwner, spottedBy: by, comment: str(d.comment, 1000) || undefined, update: str(d.update, 1000) || undefined };
    // Left undefined when it's for the desk only, which takes it off the front page.
    if (d.front) out.frontPage = {
      summary: str(d.summary, 300) || undefined,
      advertiser: str(d.advertiser, 120) || 'Unknown', tags: tagList(d.tags),
    };
    else out.frontPage = undefined;
    let last = '';
    for (const s of STEPS) {
      const v = str(d.dates?.[s], 10);
      if (v && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) throw new Problem('One of the dates isn’t valid.');
      if (v && v < last) throw new Problem('The dates are out of order.');
      if (v) last = v;
      out[s] = v || undefined;
    }
    if (!out.reported) throw new Problem('The reported date is missing.');
    return out;
  }
  return {
    title, verdict: d.verdict === 'bad' ? 'bad' : 'good', tags: tagList(d.tags),
    summary: need(d.summary, 300, 'The subheadline'), location,
    advertiser: str(d.advertiser, 120) || 'Unknown', mediaOwner, postedBy: by,
    posterComment: str(d.comment, 1000) || undefined,
  };
}

const tagList = (v) => [...new Set(str(v, 300).split(',').map(slug).filter(Boolean))];
const now = () => new Date().toISOString().slice(0, 19) + 'Z';

function slug(s) {
  return s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’"“”]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
}

// ---------- Tips in R2 ----------

const tipId = (v) => {
  if (typeof v !== 'string' || !/^[\w-]{10,60}$/.test(v)) throw new Problem('Unknown tip.', 404);
  return v;
};
async function listPending(env) {
  const ids = new Set();
  let cursor;
  do {
    const page = await env.TIPS.list({ prefix: 'pending/', cursor });
    for (const o of page.objects) if (o.key.endsWith('/tip.json')) ids.add(o.key.split('/')[1]);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  // Ids start with the time, so this is newest first.
  const newest = [...ids].sort().reverse();
  const tips = await Promise.all(newest.slice(0, 100).map(async (id) => {
    try { return { ...(await (await env.TIPS.get(`pending/${id}/tip.json`)).json()), id }; } catch { return null; }
  }));
  return { total: newest.length, tips: tips.filter(Boolean) };
}
async function moveTip(env, id, from, to) {
  const { objects } = await env.TIPS.list({ prefix: `${from}/${id}/` });
  if (!objects.length) throw new Problem('That tip isn’t there any more. Reload the page.', 404);
  for (const o of objects) {
    const file = await env.TIPS.get(o.key);
    await env.TIPS.put(o.key.replace(`${from}/`, `${to}/`), file.body, { httpMetadata: file.httpMetadata });
  }
  await env.TIPS.delete(objects.map((o) => o.key));
}

// ---------- Actions ----------

async function state(env) {
  const [pending, files] = await Promise.all([listPending(env), readContent(env)]);
  const items = files.map(({ text, ...f }) => {
    try { return { ...f, data: split(text).doc.toJS() }; } catch { return null; }
  }).filter(Boolean);
  return json({ ...pending, items, site: env.SITE_URL });
}

/** Check an uploaded photo and get it ready to commit. */
async function readPhoto(photo) {
  if (!photo || typeof photo === 'string' || photo.size > MAX_PHOTO) throw new Problem('The photo is missing or too big.');
  const bytes = new Uint8Array(await photo.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Problem('The photo isn’t a JPG.');
  return bytes.toBase64 ? bytes.toBase64() : btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

/** Only photos we put in public/ads ourselves, and that no other page still uses, may be deleted. */
const deletable = (images, others) => images
  .filter((image) => /^\/ads\/[\w-][\w.-]*$/.test(image) && !others.some((f) => f.text.includes(image)))
  .map((image) => ({ path: `public${image}`, text: null }));

async function publish(env, form) {
  const id = tipId(form.get('id'));
  const kind = form.get('kind');
  if (!DIRS[kind]) throw new Problem('Pick where it should go.');
  const fields = clean(kind, JSON.parse(form.get('data')));
  const base64 = await readPhoto(form.get('photo'));
  if (!(await env.TIPS.head(`pending/${id}/tip.json`))) throw new Problem('That tip has already been dealt with. Reload the page.', 409);

  if (fields.frontPage) fields.frontPage.added = now();
  const taken = new Set((await readContent(env)).map((f) => f.id));
  const base = slug(fields.title) || 'tip';
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;

  const image = { image: `/ads/${name}.jpg`, imageAlt: str(JSON.parse(form.get('data')).alt, 300) || `Photo of the ad at ${fields.location}` };
  const { title, ...others } = fields;
  const doc = new Document({ title, ...image, ...others, ...(kind === 'ad' && { added: now() }) });
  await commit(env, `${kind === 'fix' ? 'Add to the Fix-it desk' : 'Add ad'}: ${title}`, [
    { path: `${DIRS[kind]}/${name}.md`, text: join(doc, '\n') },
    { path: `public/ads/${name}.jpg`, base64 },
  ]);
  try { await moveTip(env, id, 'pending', 'done'); } catch (e) {
    console.error('move', e);
    return json({ ok: true, name, warning: 'It’s published, but the tip couldn’t be cleared from this list. Bin it so it isn’t published twice.' });
  }
  return json({ ok: true, name });
}

async function findFile(env, body) {
  const files = await readContent(env);
  const file = files.find((f) => f.kind === body.kind && f.id === body.id);
  if (!file) throw new Problem('That one isn’t on the site any more. Reload the page.', 404);
  if (file.version !== body.version) throw new Problem('This was changed somewhere else since you opened it. Reload the page and try again.', 409);
  return { file, files };
}

/** The extra photos on a Fix-it post: keep, reword or drop the ones it has, and add new ones. */
async function morePhotos(id, had, want, form) {
  if (want.length > MAX_MORE) throw new Problem(`That’s too many photos. A post can have ${MAX_MORE} extra ones.`);
  const photos = [], uploads = [];
  const stamp = Date.now().toString(36);
  for (const p of want) {
    const caption = str(p?.caption, 300) || undefined;
    if (p?.image) {
      const old = had.find((x) => x.image === p.image);
      if (!old) throw new Problem('One of those photos isn’t on this post any more. Reload the page.', 409);
      photos.push({ image: old.image, caption, added: old.added });
    } else {
      // A new name every time, so browsers never show an older photo in its place.
      const image = `/ads/${id}-${stamp}-${uploads.length + 1}.jpg`;
      uploads.push({ path: `public${image}`, base64: await readPhoto(form.get(`photo${p?.file}`)) });
      photos.push({ image, caption, added: now() });
    }
  }
  return { photos, uploads, dropped: had.map((x) => x.image).filter((image) => !photos.some((p) => p.image === image)) };
}

async function save(env, form) {
  const body = JSON.parse(form.get('body'));
  const { file, files } = await findFile(env, body);
  const fields = clean(file.kind, body.data ?? {});
  const { doc, rest } = split(file.text);
  const changes = [];
  if (file.kind === 'fix' && Array.isArray(body.data?.photos)) {
    const { photos, uploads, dropped } = await morePhotos(file.id, doc.toJS().photos ?? [], body.data.photos, form);
    fields.photos = photos.length ? photos : undefined;
    changes.push(...uploads, ...deletable(dropped.filter((image) => image !== doc.toJS().image), files.filter((f) => f !== file)));
  }
  // Keep its place on the front page when it's already there.
  if (fields.frontPage) fields.frontPage.added = doc.toJS().frontPage?.added ?? now();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) doc.delete(k);
    else if (JSON.stringify(doc.toJS()[k]) !== JSON.stringify(v)) doc.set(k, v);
  }
  const text = join(doc, rest);
  if (text !== file.text) await commit(env, `Update ${file.kind === 'fix' ? 'Fix-it tip' : 'ad'}: ${fields.title}`, [{ path: `${DIRS[file.kind]}/${file.id}.md`, text }, ...changes]);
  return json({ ok: true });
}

async function remove(env, body) {
  const { file, files } = await findFile(env, body);
  const { title, image, photos = [] } = split(file.text).doc.toJS();
  // Delete its photos too, unless another page still uses them.
  const images = [...new Set([image, ...photos.map((p) => p.image)])];
  await commit(env, `Take down: ${title}`, [{ path: `${DIRS[file.kind]}/${file.id}.md`, text: null }, ...deletable(images, files.filter((f) => f !== file))]);
  return json({ ok: true });
}

const TYPE_BY_ENDING = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', svg: 'image/svg+xml' };

/** A published photo straight from the repository, for the minute or two before the site has it. */
async function sitePhoto(env, name) {
  const type = /^[\w-]+(\.[\w-]+)*$/.test(name) && TYPE_BY_ENDING[name.split('.').pop().toLowerCase()];
  if (!type) return new Response('Not found', { status: 404 });
  const res = await fetch(`${env.GITHUB_API ?? 'https://api.github.com'}/repos/${env.GITHUB_REPO}/contents/public/ads/${name}?ref=${env.GITHUB_BRANCH}`, {
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'ads-nauseam-admin' },
  });
  if (!res.ok) return new Response('Not found', { status: 404 });
  return new Response(res.body, { headers: { 'Content-Type': type } });
}

async function photo(env, id) {
  const { objects } = await env.TIPS.list({ prefix: `pending/${tipId(id)}/photo.` });
  const file = objects[0] && await env.TIPS.get(objects[0].key);
  if (!file) return new Response('Not found', { status: 404 });
  const type = file.httpMetadata?.contentType;
  return new Response(file.body, { headers: { 'Content-Type': IMAGE_TYPES.includes(type) ? type : 'application/octet-stream' } });
}

// ---------- Routing ----------

async function route(request, env) {
  const url = new URL(request.url);
  const at = `${request.method} ${url.pathname}`;
  if (at === 'GET /') return null; // the page itself, see below
  if (request.method === 'GET' && FONTS[url.pathname]) return new Response(FONTS[url.pathname], { headers: { 'Content-Type': 'font/woff2' } });
  if (at === 'GET /api/state') return state(env);
  if (request.method === 'GET' && url.pathname.startsWith('/photo/')) return photo(env, url.pathname.slice(7));
  if (request.method === 'GET' && url.pathname.startsWith('/site-photo/')) return sitePhoto(env, url.pathname.slice(12));
  if (request.method === 'POST') {
    // Only our own page may make changes.
    if (request.headers.get('Origin') !== url.origin) return json({ error: 'Forbidden' }, 403);
    if (url.pathname === '/api/publish') return publish(env, await request.formData());
    if (url.pathname === '/api/save') return save(env, await request.formData());
    const body = await request.json();
    if (url.pathname === '/api/remove') return remove(env, body);
    if (url.pathname === '/api/bin') { await moveTip(env, tipId(body.id), 'pending', 'binned'); return json({ ok: true }); }
    if (url.pathname === '/api/unbin') { await moveTip(env, tipId(body.id), 'binned', 'pending'); return json({ ok: true }); }
  }
  return new Response('Not found', { status: 404 });
}

export default {
  async fetch(request, env, ctx) {
    const nonce = crypto.randomUUID();
    let res;
    try {
      if (!(await guard(request, env, ctx))) res = new Response('This page is private.', { status: 403 });
      else res = (await route(request, env)) ?? new Response(page.replaceAll('__NONCE__', nonce), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    } catch (e) {
      if (!(e instanceof Problem)) console.error(e);
      res = json({ error: e instanceof Problem ? e.message : 'Something went wrong. Nothing was changed on the site.' }, e.status ?? 500);
    }
    res = new Response(res.body, res);
    const headers = {
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; font-src 'self'; connect-src 'self'; img-src 'self' blob: ${env.SITE_URL}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Robots-Tag': 'noindex',
    };
    for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
    return res;
  },
};
