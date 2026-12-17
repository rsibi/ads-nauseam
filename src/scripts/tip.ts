// Tip form helpers: show the chosen file, let a ticked problem be unticked,
// check photo size before upload, and show errors sent back by the server.
const form = document.querySelector<HTMLFormElement>('.tip-form');
if (form) {
  const MAX = 10 * 1024 * 1024;
  const messages: Record<string, string> = {
    'no-photo': 'Please add a photo.',
    'too-big': 'That photo is over 10 MB. Try a smaller one or a screenshot of it.',
    'not-an-image': 'That file isn\'t a photo we can take. JPG or PNG works best.',
    'no-where': 'Please tell us where you saw it.',
    'spam-check': 'The spam check didn\'t go through. Please try again.',
    form: 'Something went wrong sending that. Please try again.',
  };
  const errorBox = document.getElementById('tip-error')!;
  const code = new URLSearchParams(location.search).get('error');
  if (code) {
    errorBox.textContent = messages[code] ?? messages.form;
    errorBox.hidden = false;
  }

  const file = form.querySelector<HTMLInputElement>('input[type=file]')!;
  const label = form.querySelector<HTMLElement>('[data-file-label]')!;
  file.addEventListener('change', () => {
    const f = file.files?.[0];
    if (!f) return;
    if (f.size > MAX) {
      file.value = '';
      errorBox.textContent = messages['too-big'];
      errorBox.hidden = false;
      return;
    }
    errorBox.hidden = true;
    label.textContent = `Added: ${f.name}`;
  });

  // Radios can't normally be unticked; let a second tap clear the choice.
  for (const r of form.querySelectorAll<HTMLInputElement>('input[name=problem]')) {
    let was = false;
    r.addEventListener('pointerdown', () => { was = r.checked; });
    r.addEventListener('click', () => { if (was) { r.checked = false; was = false; } });
  }

  form.addEventListener('submit', () => {
    const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    btn.disabled = true;
    btn.classList.add('sending');
  });
}
