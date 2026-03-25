(function() {
  const STORAGE_KEY = 'ai-ui-agent-theme';
  function getTheme() { return localStorage.getItem(STORAGE_KEY) || 'dark'; }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(STORAGE_KEY, t);
  }
  setTheme(getTheme());
  window.toggleTheme = function() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
  };
  window.getTheme = getTheme;
})();
