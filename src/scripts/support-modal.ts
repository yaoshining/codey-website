const dialog = document.querySelector<HTMLDialogElement>('#support-dialog');
const closeButton = dialog?.querySelector<HTMLButtonElement>('[data-support-close]');

if (dialog && closeButton && typeof dialog.showModal === 'function') {
  const root = document.documentElement;
  let originalPadding: { value: string; priority: string } | null = null;
  let opener: HTMLElement | null = null;
  let backdropPress = false;
  const targets = document.querySelectorAll<HTMLElement>('[data-support-open]');
  for (const target of targets) {
    target.setAttribute('aria-haspopup', 'dialog');
    target.setAttribute('aria-controls', dialog.id);
    target.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || dialog.open) return;
      event.preventDefault();
      opener = target;
      backdropPress = false;
      const scrollbarWidth = window.innerWidth - root.clientWidth;
      if (scrollbarWidth > 0) {
        originalPadding = {
          value: root.style.getPropertyValue('padding-right'),
          priority: root.style.getPropertyPriority('padding-right'),
        };
        const padding = parseFloat(getComputedStyle(root).paddingRight) || 0;
        root.style.setProperty('padding-right', `${padding + scrollbarWidth}px`, originalPadding.priority);
      }
      root.classList.add('support-open');
      dialog.showModal();
      closeButton.focus();
    });
  }

  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('pointerdown', (event) => { backdropPress = event.target === dialog; });
  dialog.addEventListener('pointercancel', () => { backdropPress = false; });
  dialog.addEventListener('click', (event) => {
    if (backdropPress && event.target === dialog) dialog.close();
    backdropPress = false;
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    root.classList.remove('support-open');
    if (originalPadding) {
      root.style.setProperty('padding-right', originalPadding.value, originalPadding.priority);
      originalPadding = null;
    }
    opener?.focus({ preventScroll: true });
    opener = null;
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
      .filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    const destination = event.shiftKey ? controls.at(-1) : controls[0];
    if (document.activeElement === edge && destination) {
      event.preventDefault();
      destination.focus();
    }
  });
}

export {};
