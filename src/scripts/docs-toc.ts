const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-doc-toc]')];
const sections = [...document.querySelectorAll<HTMLHeadingElement>('.docs-article__section > h2[id]')];

if (sections.length) {
  const anchorOffset = 72;
  let frame = 0;
  let current = '';
  let pinnedSection: HTMLHeadingElement | undefined;

  function activate(section: HTMLHeadingElement) {
    if (section.id === current) return;
    current = section.id;
    for (const link of links) {
      if (link.hash === `#${current}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function sectionForHash(hash: string) {
    return sections.find((section) => `#${section.id}` === hash);
  }

  function update() {
    frame = 0;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (pinnedSection) {
      // Native anchor scrolling can be clamped, and the final position can be rounded.
      const margin = parseFloat(getComputedStyle(pinnedSection).scrollMarginTop) || 0;
      const destination = Math.min(maxScroll, Math.max(0, window.scrollY + pinnedSection.getBoundingClientRect().top - margin));
      if (Math.abs(window.scrollY - destination) <= 1) {
        activate(pinnedSection);
        return;
      }
      // The URL keeps its fragment during manual scrolling; it no longer controls highlighting.
      pinnedSection = undefined;
    }
    if (maxScroll > 4 && window.scrollY >= maxScroll - 4) {
      activate(sections[sections.length - 1]);
      return;
    }
    activate(sections.reduce(
      (latest, section) => section.getBoundingClientRect().top <= anchorOffset ? section : latest,
      sections[0],
    ));
  }

  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function pinAnchor(hash: string) {
    pinnedSection = sectionForHash(hash);
    if (pinnedSection) activate(pinnedSection);
    else scheduleUpdate();
  }

  pinAnchor(location.hash);
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('hashchange', () => pinAnchor(location.hash));
  for (const link of links) {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // Clicking the current fragment again does not emit hashchange.
      pinAnchor(link.hash);
    });
  }
  for (const details of document.querySelectorAll<HTMLDetailsElement>('.docs-compact-nav details')) {
    details.addEventListener('toggle', scheduleUpdate);
  }
}
