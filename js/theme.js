/* ============================================================
   HireHub — theme bootstrap
   Loads BEFORE paint (referenced in <head>) to avoid a flash
   of the wrong theme. Reads the manual choice saved in
   localStorage 'theme' ('light' | 'dark'); if absent, the OS
   preference in css/tokens.css applies.
   ============================================================ */
(function () {
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch (e) {
    /* localStorage unavailable (private mode) — OS preference is fine */
  }
})();

/* Shared toggle used by the navbar button and the login page button. */
window.toggleTheme = function () {
  var root = document.documentElement;
  var isDark = root.getAttribute('data-theme') === 'dark' ||
    (!root.hasAttribute('data-theme') &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  var next = isDark ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
  return next;
};

/* Returns 'light' | 'dark' for the current effective theme. */
window.getTheme = function () {
  var attr = document.documentElement.getAttribute('data-theme');
  if (attr) return attr;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

/* ------------------------------------------------------------
   Toast helper — tiny transient notification stack.
   Lives here because this file loads in <head> on every page
   (header pages, login and the dashboard all get it).
   ------------------------------------------------------------ */
window.showToast = function (message, type) {
  var stack = document.querySelector('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  var toast = document.createElement('div');
  toast.className = 'toast ' + (type || 'success');
  toast.textContent = message;
  stack.appendChild(toast);
  setTimeout(function () { toast.remove(); }, 4000);
};
