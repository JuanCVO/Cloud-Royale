/**
 * Copia texto al portapapeles. Usa `navigator.clipboard` si existe y, si falta
 * o falla (por ejemplo en HTTP sobre una IP local), recurre a un textarea
 * temporal con `document.execCommand('copy')`. Nunca lanza.
 */
function copyWithTextarea(text: string): boolean {
  let textarea: HTMLTextAreaElement | null = null;
  try {
    textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    try {
      textarea?.remove();
    } catch {
      // Sin acción: el textarea ya no está en el documento.
    }
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Se intenta el método alternativo.
  }
  return copyWithTextarea(text);
}
