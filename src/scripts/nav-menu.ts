const menu = document.querySelector<HTMLDetailsElement>('[data-nav-menu]');
const trigger = menu?.querySelector<HTMLElement>('summary');

if (menu && trigger) {
  const narrow = matchMedia('(max-width: 374px)');
  function closeMenu(restoreFocus: boolean) {
    if (!menu?.open || !trigger) return;
    menu.open = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  const sync = () => trigger.setAttribute('aria-expanded', String(menu.open));
  sync();
  menu.addEventListener('toggle', sync);
  document.addEventListener('keydown', (event) => {
    if (menu.open && event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      closeMenu(true);
    }
  });
  document.addEventListener('click', (event) => {
    if (!menu.open || !(event.target instanceof Element)) return;
    if (event.target.closest('[data-nav-menu] a')) closeMenu(true);
    else if (!menu.contains(event.target)) closeMenu(menu.contains(document.activeElement));
  });
  narrow.addEventListener('change', ({ matches }) => {
    if (matches || !menu.open) return;
    const focused = menu.contains(document.activeElement);
    closeMenu(false);
    if (focused) document.querySelector<HTMLElement>('.site-header__brand')?.focus({ preventScroll: true });
  });
}

export {};
