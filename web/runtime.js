export const isStatic = document.documentElement.dataset.mode === 'static';
export function asset(path) { return new URL('../'+path.replace(/^\//,''), import.meta.url).href; }
