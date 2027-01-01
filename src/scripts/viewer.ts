// Open a photo full screen. Click it again to see it at its real size.
// Without this script the links still open the photo file itself.
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const viewer = get<HTMLDialogElement>('viewer');
const stage = get('viewer-stage');
const img = get<HTMLImageElement>('viewer-img');
const prev = get('viewer-prev');
const next = get('viewer-next');
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-photo]')];
let at = 0;

function show(i: number) {
  at = (i + links.length) % links.length;
  stage.classList.remove('zoomed');
  img.src = links[at].href;
  img.alt = links[at].querySelector('img')!.alt;
  get('viewer-caption').textContent = links[at].dataset.caption ?? '';
  get('viewer-count').textContent = links.length > 1 ? `${at + 1} of ${links.length}` : '';
  prev.hidden = next.hidden = links.length < 2;
}
links.forEach((a, i) => a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  show(i);
  viewer.showModal();
}));
prev.addEventListener('click', () => show(at - 1));
next.addEventListener('click', () => show(at + 1));
get('viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('keydown', (e) => {
  if (links.length > 1 && e.key === 'ArrowLeft') show(at - 1);
  if (links.length > 1 && e.key === 'ArrowRight') show(at + 1);
});
img.addEventListener('click', (e) => {
  // Zoom in on the spot that was clicked.
  const box = img.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
  if (stage.classList.toggle('zoomed')) {
    stage.scrollTo(x * img.offsetWidth - stage.clientWidth / 2, y * img.offsetHeight - stage.clientHeight / 2);
  }
});
