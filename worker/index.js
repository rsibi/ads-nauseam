// Ads Nauseam Worker.
// Everything is a static file served from dist/ except POST /api/tip,
// which takes a tip (photo + a few fields), checks Turnstile (spam check),
// and saves it into the private R2 bucket under pending/ for review.
// Nothing saved here is ever shown on the site automatically.

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const PHOTO_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};
const PROBLEMS = ['typo', 'screen-out', 'damaged', 'outdated', 'other'];

const back = (request, path) => Response.redirect(new URL(path, request.url).toString(), 303);
const fail = (request, code) => back(request, `/tip/?error=${code}#form`);

function text(form, name, max) {
  const v = form.get(name);
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

async function turnstileOk(token, secret, ip) {
  if (!token || !secret) return false; // fail closed if not configured
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}

export async function handleTip(request, env) {
  // Only accept form posts from our own pages.
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return new Response('Forbidden', { status: 403 });

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail(request, 'form');
  }

  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (!(await turnstileOk(text(form, 'cf-turnstile-response', 4096), env.TURNSTILE_SECRET, ip))) {
    return fail(request, 'spam-check');
  }

  const photo = form.get('photo');
  if (!photo || typeof photo === 'string' || photo.size === 0) return fail(request, 'no-photo');
  if (photo.size > MAX_PHOTO_BYTES) return fail(request, 'too-big');
  const ext = PHOTO_TYPES[photo.type];
  if (!ext) return fail(request, 'not-an-image');

  const where = text(form, 'where', 200);
  if (!where) return fail(request, 'no-where');
  const problem = text(form, 'problem', 20);

  const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 8)}`;
  const meta = {
    id,
    receivedAt: new Date().toISOString(),
    where,
    take: text(form, 'take', 1000),
    problem: PROBLEMS.includes(problem) ? problem : null,
    needsFixing: PROBLEMS.includes(problem),
    name: text(form, 'name', 80),
    photo: `photo.${ext}`,
    photoType: photo.type,
    photoBytes: photo.size,
  };

  await env.TIPS.put(`pending/${id}/photo.${ext}`, photo.stream(), { httpMetadata: { contentType: photo.type } });
  await env.TIPS.put(`pending/${id}/tip.json`, JSON.stringify(meta, null, 2), {
    httpMetadata: { contentType: 'application/json' },
  });

  return back(request, '/tip/thanks/');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/tip') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      return handleTip(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
