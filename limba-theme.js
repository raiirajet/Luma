// Apply the stored appearance before the first styled frame, including browser chrome.
(() => {
  let preference = 'light';
  try {
    const saved = JSON.parse(localStorage.getItem('luma_auto_theme'));
    if (['light', 'dark', 'system'].includes(saved)) preference = saved;
  } catch { /* Invalid or inaccessible storage: retain the light default. */ }
  const root = document.documentElement;
  if (preference === 'system') delete root.dataset.theme;
  else root.dataset.theme = preference;
  const dark = preference === 'dark' || (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#08151f' : '#f5f6fb';
})();
