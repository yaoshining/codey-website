const sources = import.meta.glob<string>('../assets/svg/**/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
});

export interface SvgOptions {
  class?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
  width?: number | string;
  height?: number | string;
}

const escapeAttr = (value: string) =>
  value.replace(/[&"<>'\u0000]/g, (char) =>
    ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;', "'": '&#39;' })[char] ?? '');

export function getSvg(name: string, options: SvgOptions = {}): string {
  const path = `../assets/svg/${name}.svg`;
  const source = sources[path];
  if (source === undefined) {
    throw new Error(`找不到 SVG 素材：src/assets/svg/${name}.svg`);
  }
  const opening = /<svg(?=\s|\/?>)(?:[^>"']|"[^"]*"|'[^']*')*>/;
  if (!opening.test(source)) throw new Error(`SVG 素材没有根元素：src/assets/svg/${name}.svg`);
  return source.trim().replace(/^\s*(?:<\?xml[^?]*\?>\s*)?/, '').replace(opening, (tag) => {
    for (const key of ['class', 'aria-hidden', 'width', 'height'] as const) {
      const value = options[key];
      if (value === undefined) continue;
      const attribute = new RegExp(`\\s${key}\\s*=\\s*("([^"]*)"|'([^']*)')`);
      const existing = tag.match(attribute);
      if (key === 'class' && existing) {
        const prior = existing[2] ?? existing[3];
        tag = tag.replace(attribute, () => ` class="${prior.replace(/"/g, '&quot;')} ${escapeAttr(String(value))}"`);
        continue;
      }
      tag = tag.replace(attribute, '').replace(/\/?>$/, (end) => ` ${key}="${escapeAttr(String(value))}"${end}`);
    }
    return tag;
  });
}
