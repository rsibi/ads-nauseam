// Keep the "Open for N days" counts on the Fix-it desk current.
const now = new Date();
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
for (const el of document.querySelectorAll<HTMLElement>('[data-open-since]')) {
  const days = Math.max(0, Math.round((today - Date.parse(el.dataset.openSince!)) / 86400000));
  el.textContent = `Open for ${days} ${days === 1 ? 'day' : 'days'}`;
}
