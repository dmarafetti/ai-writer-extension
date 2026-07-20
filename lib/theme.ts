/**
 * Applies the system color scheme to the document and keeps it in sync with
 * OS-level changes. HeroUI components and the extension's custom palette both
 * key off the `data-theme` attribute on <html>.
 */
export function followSystemTheme(): void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    document.documentElement.dataset.theme = media.matches ? 'dark' : 'light';
  };
  apply();
  media.addEventListener('change', apply);
}
