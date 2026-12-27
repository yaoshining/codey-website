for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-code]')) {
  const block = button.closest('[data-code-block]');
  const code = block?.querySelector<HTMLElement>('[data-code-source]');
  const status = block?.querySelector<HTMLElement>('[data-copy-status]');
  const label = button.querySelector('[data-copy-label]');
  if (!code || !status || !label) continue;

  let reset: number | undefined;
  let busy = false;
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    window.clearTimeout(reset);
    try {
      const original = code.dataset.codeOriginal;
      await navigator.clipboard.writeText(original === undefined ? code.textContent ?? '' : JSON.parse(original));
      label.textContent = '已复制';
      status.textContent = '已复制';
      button.dataset.copied = '';
    } catch {
      delete button.dataset.copied;
      label.textContent = '复制';
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent = selection ? '已选中代码，请手动复制。' : '无法自动复制，请手动选择并复制代码。';
    } finally {
      busy = false;
      reset = window.setTimeout(() => {
        label.textContent = '复制';
        status.textContent = '';
        delete button.dataset.copied;
      }, 1500);
    }
  });
}

export {};
