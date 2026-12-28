// Classic, same-origin script runs before the static article can paint.
// Keep this independent of the application and its deferred module graph.
(() => {
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }
  const settings = { ...read('hr-a11y-v1'), ...read('scu-atlas-access-v1') };
  const scale = settings.size === 'max' ? 2 : settings.size === 'extra' ? 1.5 : settings.size === 'large' ? 1.25 : 1;
  const root = document.documentElement;
  if (settings.contrast) root.classList.add('high-contrast');
  if (scale > 1) {
    root.style.setProperty('--reading-scale', String(scale));
    root.setAttribute('data-enlarged-text', '');
  }
})();
