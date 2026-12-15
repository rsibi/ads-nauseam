// "Share this ad": use the phone's share sheet when there is one, otherwise copy the link.
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-share]')) {
  btn.addEventListener('click', async () => {
    const url = location.href;
    const title = document.title;
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* cancelled */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      const label = btn.textContent;
      btn.textContent = 'Link copied';
      setTimeout(() => { btn.textContent = label; }, 2000);
    } catch {
      prompt('Copy this link:', url);
    }
  });
}
