const deck = document.querySelector<HTMLElement>('[data-pixel-deck]');
const live = deck?.querySelector<HTMLElement>('[data-deck-live]');
const lcd = deck?.querySelector<HTMLButtonElement>('[data-deck-wordmark]');

if (deck && live && lcd) {
  const keys = Array.from(deck.querySelectorAll<HTMLButtonElement>('[data-deck-key]'));
  const examples = new Map(
    Array.from(deck.querySelectorAll<HTMLTemplateElement>('template[data-deck-example]'),
      (template) => [template.dataset.deckExample, template] as const),
  );

  const setKey = (command: string) => {
    deck.dataset.active = command;
    for (const key of keys) key.setAttribute('aria-pressed', String(key.dataset.deckKey === command));
  };

  // The shared shell sets data-theme in the head before the first paint.
  setKey(document.documentElement.dataset.theme === 'dark' ? 'review' : 'plan');

  deck.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button');
    if (!button) return;

    if (button.hasAttribute('data-theme-pressed')) {
      button.dispatchEvent(new CustomEvent('codey:toggle-theme', { bubbles: true }));
    } else if (button === lcd) {
      const showPixel = lcd.getAttribute('aria-pressed') !== 'true';
      deck.dataset.wordmark = showPixel ? 'pixel' : 'bold';
      lcd.setAttribute('aria-pressed', String(showPixel));
    } else {
      const command = button.dataset.deckKey;
      if (!command || command === deck.dataset.active) return;
      const nextExample = examples.get(command);
      if (!nextExample) return;
      setKey(command);
      live.replaceChildren(nextExample.content.cloneNode(true));
    }
  });
}
