// Masthead date: today's date in the visitor's own browser.
for (const el of document.querySelectorAll<HTMLElement>('[data-today]')) {
  el.textContent = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}
