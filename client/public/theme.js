// Apply the saved palette before the first paint, including on slow connections.
(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  let saved;
  try {
    saved = localStorage.getItem('creatorpilot.theme');
  } catch {
    // Storage may be blocked in private browsing.
  }
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  else root.dataset.theme = system.matches ? 'dark' : 'light';
  root.style.colorScheme = root.dataset.theme;
  root.style.backgroundColor = root.dataset.theme === 'dark' ? '#121214' : '#f8f8f8';
})();
