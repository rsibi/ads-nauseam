// Fix-it desk: keep the day counts current, and filter by status and problem.
// The chosen filters live in the URL (?status=fixed&problem=typo) so a view can be shared.
const now = new Date();
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
for (const el of document.querySelectorAll<HTMLElement>('[data-open-since]')) {
  const days = Math.max(0, Math.round((today - Date.parse(el.dataset.openSince!)) / 86400000));
  el.textContent = `Open for ${days} ${days === 1 ? 'day' : 'days'}`;
}

const rows = [...document.querySelectorAll<HTMLElement>('.fix-row')];
const statusBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-status-btn]')];
const problemBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-problem-btn]')];
const empty = document.getElementById('empty')!;

const params = new URLSearchParams(location.search);
const pick = (value: string | null, allowed: (string | undefined)[]) => (value && allowed.includes(value) ? value : 'all');
let status = pick(params.get('status'), statusBtns.map((b) => b.dataset.statusBtn));
let problem = pick(params.get('problem'), problemBtns.map((b) => b.dataset.problemBtn));

function render() {
  const inProblem = rows.filter((r) => problem === 'all' || r.dataset.problem === problem);
  const shown = inProblem.filter((r) => status === 'all' || r.dataset.status === status);
  for (const r of rows) r.hidden = !shown.includes(r);
  empty.hidden = shown.length > 0;
  for (const b of statusBtns) {
    const id = b.dataset.statusBtn!;
    b.setAttribute('aria-pressed', String(id === status));
    b.querySelector('.count')!.textContent = String(inProblem.filter((r) => id === 'all' || r.dataset.status === id).length);
  }
  for (const b of problemBtns) b.setAttribute('aria-pressed', String(b.dataset.problemBtn === problem));
  const next = new URLSearchParams();
  if (status !== 'all') next.set('status', status);
  if (problem !== 'all') next.set('problem', problem);
  const qs = next.toString();
  history.replaceState(null, '', (qs ? `?${qs}` : location.pathname) + location.hash);
}
for (const b of statusBtns) b.addEventListener('click', () => { status = b.dataset.statusBtn!; render(); });
for (const b of problemBtns) b.addEventListener('click', () => { problem = b.dataset.problemBtn!; render(); });
render();
