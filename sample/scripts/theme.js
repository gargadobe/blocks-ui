try {
  const choice = localStorage.getItem('offroute-theme');
  if (choice === 'dark' || choice === 'light') document.documentElement.dataset.theme = choice;
} catch { /* The system theme needs no persistent storage. */ }
