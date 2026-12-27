type Theme = 'light' | 'dark';

const root = document.documentElement;
const system = window.matchMedia('(prefers-color-scheme: dark)');
let manuallySelected = root.dataset.themeSource === 'user';

function syncControls(theme: Theme) {
  const dark = String(theme === 'dark');
  for (const control of document.querySelectorAll('[data-theme-toggle], [data-theme-pressed], [data-theme-switch]')) {
    if (control.getAttribute('role') === 'switch' || control.hasAttribute('aria-checked')) {
      control.setAttribute('aria-checked', dark);
    } else {
      control.setAttribute('aria-pressed', dark);
    }
  }
}

const getTheme = (): Theme => root.dataset.theme === 'dark' ? 'dark' : 'light';
const getSystemTheme = (): Theme => system.matches ? 'dark' : 'light';

function applyTheme(theme: Theme) {
  const changed = root.dataset.theme !== theme;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  syncControls(theme);
  if (changed) {
    document.dispatchEvent(new CustomEvent('codey:theme-change', { detail: { theme }, bubbles: true }));
  }
}

function toggleTheme() {
  const theme = getTheme() === 'light' ? 'dark' : 'light';
  manuallySelected = true;
  root.dataset.themeSource = 'user';
  try {
    localStorage.setItem('codey.theme', theme);
  } catch {
    try { sessionStorage.setItem('codey.theme', theme); } catch { /* Keep the current document's choice. */ }
  }
  applyTheme(theme);
}

applyTheme(root.dataset.theme ? getTheme() : location.hash === '#night' ? 'dark' : getSystemTheme());
root.dataset.themeReady = '';
document.addEventListener('click', (event) => {
  if (event.defaultPrevented) return;
  if (event.target instanceof Element && event.target.closest('[data-theme-toggle]')) toggleTheme();
});
document.addEventListener('codey:toggle-theme', (event) => {
  if (!event.defaultPrevented) toggleTheme();
});
window.addEventListener('codey:toggle-theme', (event) => {
  if (event.target === window && !event.defaultPrevented) toggleTheme();
});
system.addEventListener('change', () => {
  if (!manuallySelected) applyTheme(getSystemTheme());
});
