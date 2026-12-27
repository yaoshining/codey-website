for (const installer of document.querySelectorAll<HTMLElement>('[data-install-tabs]')) {
  const tabs = [...installer.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = tabs.map((tab) => {
    const id = tab.getAttribute('aria-controls');
    const panel = id ? document.getElementById(id) : null;
    return panel && installer.contains(panel) ? panel : null;
  });

  function select(index: number) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = panels[i];
      if (panel) panel.hidden = !selected;
    });
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (event) => {
      let target: number;
      switch (event.key) {
        case 'ArrowRight': target = (i + 1) % tabs.length; break;
        case 'ArrowLeft': target = (i - 1 + tabs.length) % tabs.length; break;
        case 'Home': target = 0; break;
        case 'End': target = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(target);
      tabs[target].focus();
    });
  });
}
