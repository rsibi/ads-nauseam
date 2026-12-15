/** Escape text for HTML, then turn *words* into <em>words</em>. Nothing else is allowed through. */
export function inlineItalics(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  return escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
