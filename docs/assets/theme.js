try {
  const choice = localStorage.getItem('blocks-theme');
  if (choice === 'dark' || choice === 'light') document.documentElement.dataset.theme = choice;
} catch { /* The system theme works when local storage is unavailable. */ }
