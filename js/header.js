/* ============================================================
   HireHub — shared header/footer loader + header behaviour
   ------------------------------------------------------------
   1. Injects header.html into #header-placeholder and
      footer.html into #footer-placeholder (fetch + innerHTML,
      same pattern as always — must be served over HTTP).
   2. Single implementation of the mobile menu (the old copy in
      js/scripts.js and the inline <script> in header.html are
      gone — innerHTML-injected scripts never ran anyway).
   3. Auth state (Logout button + seeker "My Profile") from
      localStorage 'authToken', with JWT role decoding.
   4. Theme toggle, active-link highlight, mobile search.
   ============================================================ */
(function () {
    'use strict';

    /* ---------- 1. Inject shared partials ---------- */
    function injectPartial(url, targetId) {
        var target = document.getElementById(targetId);
        if (!target) return Promise.resolve(null);

        return fetch(url)
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.text();
            })
            .then(function (html) {
                target.innerHTML = html;
                return target;
            })
            .catch(function (err) {
                console.error('Failed to load ' + url + ':', err);
                if (targetId === 'header-placeholder') {
                    target.innerHTML =
                        '<p style="color:#dc2626;text-align:center;padding:1rem;">' +
                        'Error: Could not load page header.</p>';
                }
                return null;
            });
    }

    /* ---------- 2. Header behaviour (runs after injection) ---------- */
    function initHeader() {
        var hamburger = document.querySelector('.hamburger-menu');
        var navMenu = document.querySelector('.nav-menu');
        var overlay = document.querySelector('.overlay');
        var closeBtn = document.querySelector('.nav-menu-close');
        var lastFocused = null;

        function openMenu() {
            if (!navMenu) return;
            lastFocused = document.activeElement;
            navMenu.classList.add('active');
            if (overlay) overlay.classList.add('active');
            if (hamburger) hamburger.setAttribute('aria-expanded', 'true');
            document.body.style.overflow = 'hidden';
            // Focus first item so keyboard users land inside the menu
            var first = navMenu.querySelector('a, button');
            if (first) first.focus();
        }

        function closeMenu() {
            if (!navMenu) return;
            navMenu.classList.remove('active');
            if (overlay) overlay.classList.remove('active');
            if (hamburger) hamburger.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
            if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
        }

        function isMenuOpen() {
            return navMenu && navMenu.classList.contains('active');
        }

        if (hamburger) hamburger.addEventListener('click', openMenu);
        if (closeBtn) closeBtn.addEventListener('click', closeMenu);
        if (overlay) overlay.addEventListener('click', closeMenu);

        // Close when a nav link is chosen (mobile slide-in)
        if (navMenu) {
            navMenu.addEventListener('click', function (e) {
                if (e.target.closest('a') && isMenuOpen()) closeMenu();
            });
        }

        // ESC closes + simple focus trap while open
        document.addEventListener('keydown', function (e) {
            if (!isMenuOpen()) return;

            if (e.key === 'Escape') {
                closeMenu();
                return;
            }

            if (e.key === 'Tab') {
                var focusables = navMenu.querySelectorAll('a[href], button:not([disabled])');
                if (!focusables.length) return;
                var first = focusables[0];
                var last = focusables[focusables.length - 1];

                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });

        /* --- Mobile search: tap the icon to reveal the input --- */
        var searchForm = document.querySelector('.search-container form');
        var searchIcon = document.querySelector('.search-container .fa-search');
        var searchInput = document.querySelector('.search-container input');

        if (searchForm && searchIcon) {
            searchIcon.addEventListener('click', function (event) {
                event.preventDefault();
                searchForm.classList.toggle('active');
                if (searchForm.classList.contains('active') && searchInput) {
                    searchInput.focus();
                }
            });

            // Close if tapping outside the form
            document.addEventListener('click', function (event) {
                if (searchForm.classList.contains('active') &&
                    !searchForm.contains(event.target)) {
                    searchForm.classList.remove('active');
                }
            });

            // Visual-only search — no backend to query
            searchForm.addEventListener('submit', function (e) {
                e.preventDefault();
            });
        }

        /* --- Active link highlight --- */
        var here = window.location.pathname.split('/').pop() || 'index.html';
        document.querySelectorAll('.nav-menu a[href]').forEach(function (link) {
            var href = link.getAttribute('href');
            if (href === here) link.setAttribute('aria-current', 'page');
        });

        /* --- Theme toggle --- */
        var themeBtn = document.querySelector('.theme-toggle');
        if (themeBtn) {
            themeBtn.addEventListener('click', function () {
                var next = window.toggleTheme();
                setThemeIcon(themeBtn, next);
            });
            setThemeIcon(themeBtn, window.getTheme());
        }
    }

    function setThemeIcon(btn, theme) {
        var icon = btn.querySelector('i');
        if (!icon) return;
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
        btn.setAttribute('aria-label',
            theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }

    /* ---------- 3. Auth state (Logout / My Profile) ---------- */
    function initAuth() {
        var authButton = document.getElementById('auth-button');
        var profileButton = document.getElementById('profile-button');
        var token = localStorage.getItem('authToken');

        if (!token || !authButton) return;

        // Logged in → Logout action
        authButton.textContent = 'Logout';
        authButton.href = '#';
        authButton.addEventListener('click', function (e) {
            e.preventDefault();
            localStorage.removeItem('authToken');
            window.location.href = 'login.html';
        });

        // Decode JWT payload for the role (seekers see "My Profile")
        try {
            var payloadBase64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            var payload = JSON.parse(atob(payloadBase64));
            if (payload.role === 'seeker' && profileButton) {
                profileButton.style.display = 'list-item';
            }
        } catch (error) {
            console.error('Failed to decode token:', error);
            localStorage.removeItem('authToken');
        }
    }

    /* ---------- 4. Newsletter (visual only) ---------- */
    function initNewsletter() {
        document.querySelectorAll('.newsletter-form').forEach(function (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var input = form.querySelector('input');
                if (input && input.value.trim()) {
                    window.showToast && window.showToast('Thanks! Newsletter signup is a demo.', 'success');
                    input.value = '';
                }
            });
        });
    }

    /* ---------- Toast helper (used by newsletter / demo actions) ---------- */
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

    /* ---------- Boot ---------- */
    document.addEventListener('DOMContentLoaded', function () {
        injectPartial('header.html', 'header-placeholder')
            .then(function () {
                initHeader();
                initAuth();
            })
            .then(function () {
                return injectPartial('footer.html', 'footer-placeholder');
            })
            .then(initNewsletter);
    });
})();
