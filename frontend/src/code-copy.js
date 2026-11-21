export const HTML_CODE_COPY_MARKUP =
  '<span class="codeCopyDefault" aria-hidden="true">' +
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect>' +
  '<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>' +
  '</svg></span>' +
  '<span class="codeCopyDone" aria-hidden="true">' +
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M20 6 9 17l-5-5"></path>' +
  '</svg></span>';

export function extractCodeBlockText(pre) {
  return pre?.textContent ?? '';
}

export function enhanceHtmlCodeBlocks(body) {
  [...body.querySelectorAll('pre')].forEach((pre) => {
    if (pre.parentElement?.classList.contains('codeBlock') || pre.parentElement?.closest('pre')) return;
    const wrapper = body.ownerDocument.createElement('div');
    wrapper.className = 'codeBlock';
    const button = body.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'codeCopyButton';
    button.setAttribute('aria-label', '复制代码');
    button.setAttribute('title', '复制代码');
    button.innerHTML = HTML_CODE_COPY_MARKUP;
    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(button);
    wrapper.appendChild(pre);
  });
}

export async function copyTextToClipboard(text, env = globalThis) {
  if (env.navigator?.clipboard?.writeText) {
    try {
      await env.navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand when Clipboard API is blocked (e.g. non-HTTPS context).
    }
  }
  const doc = env.document;
  if (!doc?.createElement || !doc?.body) return false;
  const textarea = doc.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  doc.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = Boolean(doc.execCommand('copy'));
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

export async function handleHtmlCodeCopyClick(
  copyButton,
  {
    copy = copyTextToClipboard,
    setTimer = (fn, ms) => window.setTimeout(fn, ms),
    clearTimer = (id) => window.clearTimeout(id),
    resetMs = 1800,
  } = {},
) {
  const pre = copyButton?.closest?.('.codeBlock')?.querySelector?.('pre');
  const text = extractCodeBlockText(pre);
  if (!text) return false;
  const ok = await copy(text);
  if (!ok) return false;
  copyButton.classList.add('isCopied');
  copyButton.setAttribute('aria-label', '已复制代码');
  copyButton.setAttribute('title', '已复制代码');
  if (copyButton.dataset.copyTimer) {
    clearTimer(Number(copyButton.dataset.copyTimer));
  }
  copyButton.dataset.copyTimer = String(
    setTimer(() => {
      copyButton.classList.remove('isCopied');
      copyButton.setAttribute('aria-label', '复制代码');
      copyButton.setAttribute('title', '复制代码');
    }, resetMs),
  );
  return true;
}
