try {
  const preference = JSON.parse(localStorage.getItem('luma_auto_theme'));
  if (preference !== 'system') document.documentElement.dataset.theme = preference === 'dark' ? 'dark' : 'light';
} catch {
  document.documentElement.dataset.theme = 'light';
}
