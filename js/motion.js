/* ============================================================
   HireHub — Motion controller
   ------------------------------------------------------------
   Runs on every page (defer). Adds html.js-motion ONLY when JS
   runs and the user has not asked for reduced motion, so all
   CSS-gated animations degrade to fully visible content if JS
   fails or motion is reduced.

   Exposes no global API: auth, theme and toast helpers live
   in js/header.js and js/theme.js.
   ============================================================ */
(function () {
    'use strict';

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var root = document.documentElement;

    if (!reduceMotion) root.classList.add('js-motion');

    function rafThrottle(fn) {
        var queued = false;
        return function () {
            if (queued) return;
            queued = true;
            requestAnimationFrame(function () {
                queued = false;
                fn();
            });
        };
    }

    /* --------------------------------------------------------
       Scroll progress bar (injected)
       -------------------------------------------------------- */
    (function scrollProgress() {
        if (reduceMotion) return;
        var bar = document.createElement('div');
        bar.className = 'scroll-progress';
        bar.setAttribute('aria-hidden', 'true');
        bar.innerHTML = '<span></span>';
        document.body.appendChild(bar);
        var fill = bar.firstChild;

        var update = rafThrottle(function () {
            var max = document.documentElement.scrollHeight - window.innerHeight;
            var p = max > 0 ? window.scrollY / max : 0;
            fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        });
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        update();
    })();

    /* --------------------------------------------------------
       Custom cursor ring (fine pointers, desktop only)
       -------------------------------------------------------- */
    (function cursorRing() {
        if (reduceMotion) return;
        if (!window.matchMedia('(pointer: fine)').matches) return;

        var ring = document.createElement('div');
        ring.className = 'cursor-ring';
        ring.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ring);

        var x = -100, y = -100, curX = -100, curY = -100, running = false;

        function loop() {
            curX += (x - curX) * 0.18;
            curY += (y - curY) * 0.18;
            ring.style.transform = 'translate3d(' + curX + 'px,' + curY + 'px,0)';
            if (running) requestAnimationFrame(loop);
        }

        window.addEventListener('mousemove', function (e) {
            x = e.clientX;
            y = e.clientY;
            if (!ring.classList.contains('visible')) {
                ring.classList.add('visible');
                curX = x; curY = y;
                running = true;
                requestAnimationFrame(loop);
            }
        }, { passive: true });

        document.addEventListener('mouseleave', function () {
            ring.classList.remove('visible');
        });

        // Grow over interactive elements
        document.addEventListener('mouseover', function (e) {
            if (e.target.closest('a,button,input,select,textarea,label,[role="tab"]')) {
                ring.classList.add('is-hover');
            }
        });
        document.addEventListener('mouseout', function (e) {
            if (e.target.closest('a,button,input,select,textarea,label,[role="tab"]')) {
                ring.classList.remove('is-hover');
            }
        });
    })();

    /* --------------------------------------------------------
       Preloader — skip instantly if already seen this session
       (CSS self-destructs even if this never runs)
       -------------------------------------------------------- */
    (function preloader() {
        var el = document.querySelector('.preloader');
        if (!el) return;
        try {
            if (sessionStorage.getItem('hh-preloaded') === '1' || reduceMotion) {
                el.classList.add('skipped');
                return;
            }
            sessionStorage.setItem('hh-preloaded', '1');
        } catch (e) { /* private mode — just show it once per load */ }

        el.addEventListener('click', function () { el.classList.add('skipped'); });
        document.addEventListener('keydown', function onKey(e) {
            if (e.key === 'Escape') {
                el.classList.add('skipped');
                document.removeEventListener('keydown', onKey);
            }
        });
        setTimeout(function () { el.classList.add('skipped'); }, 1600);
    })();

    /* --------------------------------------------------------
       onHeaderReady — the shared header is fetched asynchronously
       by js/header.js, so .navbar may not exist yet when this
       deferred script runs. Wait for the placeholder to fill.
       -------------------------------------------------------- */
    function onHeaderReady(fn) {
        var ph = document.getElementById('header-placeholder');
        if (!ph) return; // standalone page (e.g. login) — no navbar
        if (ph.querySelector('.navbar')) { fn(); return; }
        if (!('MutationObserver' in window)) return;
        var mo = new MutationObserver(function () {
            if (ph.querySelector('.navbar')) {
                mo.disconnect();
                fn();
            }
        });
        mo.observe(ph, { childList: true, subtree: true });
    }

    /* --------------------------------------------------------
       Navbar — scrolled state + hamburger/theme icon morph
       -------------------------------------------------------- */
    (function navbar() {
        /* Dark-mode toggle spin — binds to the static dashboard
           header immediately and to the fetched navbar on ready */
        function bindThemePulse() {
            document.querySelectorAll('.theme-toggle').forEach(function (btn) {
                if (btn.dataset.pulseBound) return;
                btn.dataset.pulseBound = '1';
                btn.addEventListener('click', function () {
                    btn.classList.remove('icon-swap');
                    void btn.offsetWidth;
                    btn.classList.add('icon-swap');
                });
            });
        }
        bindThemePulse();

        onHeaderReady(function () {
            bindThemePulse();

            var nav = document.querySelector('.navbar');
            if (!nav) return;

            var update = rafThrottle(function () {
                nav.classList.toggle('scrolled', window.scrollY > 12);
            });
            window.addEventListener('scroll', update, { passive: true });
            update();

            /* Hamburger → X: pulse the icon, then swap it at the
               midpoint. Driven by aria-expanded (via MutationObserver)
               so every close path — button, overlay, ESC, link —
               stays in sync. */
            var hamburger = document.querySelector('.hamburger-menu');
            var hIcon = hamburger && hamburger.querySelector('i');
            if (hamburger && hIcon && 'MutationObserver' in window) {
                new MutationObserver(function () {
                    var open = hamburger.getAttribute('aria-expanded') === 'true';
                    hamburger.classList.remove('icon-swap');
                    void hamburger.offsetWidth; // restart animation
                    hamburger.classList.add('icon-swap');
                    setTimeout(function () {
                        hIcon.className = open ? 'fas fa-xmark' : 'fas fa-bars';
                    }, 140);
                }).observe(hamburger, {
                    attributes: true,
                    attributeFilter: ['aria-expanded']
                });
            }
        });
    })();

    /* --------------------------------------------------------
       Off-screen pause for infinite animations
       -------------------------------------------------------- */
    (function offscreenPause() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
            });
        }, { rootMargin: '80px' });

        document.querySelectorAll('.hero, .marquee, .wave-divider, .live-badge, .float-decor')
            .forEach(function (el) { io.observe(el); });
    })();

    /* --------------------------------------------------------
       Scroll reveals + count-ups
       -------------------------------------------------------- */
    (function reveals() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                io.unobserve(entry.target);
            });
        }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

        document.querySelectorAll('[data-reveal], [data-reveal-stagger]').forEach(function (el) {
            io.observe(el);
        });

        // Stagger children: set --i on each direct child
        document.querySelectorAll('[data-reveal-stagger]').forEach(function (el) {
            Array.prototype.forEach.call(el.children, function (child, i) {
                child.style.setProperty('--i', i);
            });
        });

        /* ---- Count-up stats ---- */
        function countUp(el) {
            var target = parseFloat(el.getAttribute('data-count-to')) ||
                parseFloat(el.textContent.replace(/[^\d.]/g, '')) || 0;
            var decimals = (String(target).split('.')[1] || '').length;
            var prefix = el.getAttribute('data-count-prefix') || '';
            var suffix = el.getAttribute('data-count-suffix') || el.textContent.replace(/[\d.,\s]/g, '');
            var duration = 1500;
            var start = null;

            function fmt(val) {
                var s = decimals ? val.toFixed(decimals) :
                    Math.round(val).toLocaleString('en-US');
                return prefix + s + suffix;
            }

            function step(ts) {
                if (start === null) start = ts;
                var p = Math.min((ts - start) / duration, 1);
                var eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
                el.textContent = fmt(target * eased);
                if (p < 1) requestAnimationFrame(step);
                else el.textContent = fmt(target); // exact final value
            }
            requestAnimationFrame(step);
        }

        var countIO = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                countUp(entry.target);
                countIO.unobserve(entry.target);
            });
        }, { threshold: 0.6 });

        document.querySelectorAll('[data-count-to]').forEach(function (el) {
            countIO.observe(el);
        });
    })();

    /* --------------------------------------------------------
       Hero pointer effects — spotlight + parallax decor
       (rAF-throttled; transform/opacity only)
       -------------------------------------------------------- */
    (function heroPointer() {
        if (reduceMotion) return;
        if (!window.matchMedia('(pointer: fine)').matches) return;

        var hero = document.querySelector('.hero');
        if (!hero) return;
        var spotlight = hero.querySelector('.hero-spotlight');
        var decor = hero.querySelectorAll('[data-parallax]');

        var px = 0, py = 0, ticking = false;

        function apply() {
            ticking = false;
            if (spotlight) {
                spotlight.style.setProperty('--spot-x', px + '%');
                spotlight.style.setProperty('--spot-y', py + '%');
            }
            decor.forEach(function (el) {
                var depth = parseFloat(el.getAttribute('data-parallax')) || 10;
                var dx = (px - 50) / 50 * depth;
                var dy = (py - 50) / 50 * depth;
                el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
            });
        }

        hero.addEventListener('mousemove', function (e) {
            var rect = hero.getBoundingClientRect();
            px = ((e.clientX - rect.left) / rect.width) * 100;
            py = ((e.clientY - rect.top) / rect.height) * 100;
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(apply);
            }
        }, { passive: true });
    })();

    /* --------------------------------------------------------
       Glass search — cycling placeholders + suggestion chips
       -------------------------------------------------------- */
    (function searchTyping() {
        var input = document.querySelector('[data-cycle-placeholder]');
        if (!input || reduceMotion) return;

        var phrases;
        try {
            phrases = JSON.parse(input.getAttribute('data-cycle-placeholder'));
        } catch (e) { return; }
        if (!Array.isArray(phrases) || !phrases.length) return;

        var pi = 0, ci = 0, deleting = false, timer;

        function tick() {
            if (document.activeElement === input || input.value) {
                timer = setTimeout(tick, 600);
                return;
            }
            var word = phrases[pi];
            ci = deleting ? ci - 1 : ci + 1;
            input.setAttribute('placeholder', word.slice(0, ci));

            var delay = deleting ? 45 : 90;
            if (!deleting && ci === word.length) {
                deleting = true;
                delay = 1600;
            } else if (deleting && ci === 0) {
                deleting = false;
                pi = (pi + 1) % phrases.length;
                delay = 350;
            }
            timer = setTimeout(tick, delay);
        }
        timer = setTimeout(tick, 900);

        // Suggestion chips fill the search field
        document.querySelectorAll('.suggestion-chip').forEach(function (chip) {
            chip.addEventListener('click', function () {
                input.value = chip.textContent.trim();
                input.focus();
            });
        });
    })();

    /* --------------------------------------------------------
       Magnetic buttons (fine pointers only)
       -------------------------------------------------------- */
    (function magnetic() {
        if (reduceMotion) return;
        if (!window.matchMedia('(pointer: fine)').matches) return;

        document.querySelectorAll('[data-magnetic]').forEach(function (el) {
            var strength = parseFloat(el.getAttribute('data-magnetic')) || 0.3;

            el.addEventListener('mousemove', function (e) {
                var rect = el.getBoundingClientRect();
                var dx = e.clientX - (rect.left + rect.width / 2);
                var dy = e.clientY - (rect.top + rect.height / 2);
                el.style.transform = 'translate(' + (dx * strength).toFixed(1) + 'px,' +
                    (dy * strength).toFixed(1) + 'px)';
            });
            el.addEventListener('mouseleave', function () {
                el.style.transform = '';
            });
        });
    })();

    /* --------------------------------------------------------
       Job cards — ripple on apply + bookmark particle burst
       -------------------------------------------------------- */
    (function jobCardFx() {
        // Ripple (works without confetti library)
        document.addEventListener('click', function (e) {
            var btn = e.target.closest('.apply-button, .apply-btn');
            if (!btn || reduceMotion) return;
            var card = btn.closest('.job-card') || btn;
            var rect = btn.getBoundingClientRect();
            var host = card.getBoundingClientRect();
            var size = Math.max(rect.width, rect.height);

            var ripple = document.createElement('span');
            ripple.className = 'ripple';
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (rect.left - host.left + rect.width / 2 - size / 2) + 'px';
            ripple.style.top = (rect.top - host.top + rect.height / 2 - size / 2) + 'px';
            card.appendChild(ripple);
            setTimeout(function () { ripple.remove(); }, 650);
        });

        // Bookmark burst — canvas-confetti if loaded, icon pop always
        document.addEventListener('click', function (e) {
            var btn = e.target.closest('.save-btn, [data-bookmark]');
            if (!btn) return;

            btn.classList.remove('pop');
            void btn.offsetWidth;
            btn.classList.add('pop');

            if (reduceMotion || typeof window.confetti !== 'function') return;
            var rect = btn.getBoundingClientRect();
            window.confetti({
                particleCount: 18,
                spread: 70,
                startVelocity: 22,
                gravity: 0.9,
                scalar: 0.7,
                ticks: 90,
                origin: {
                    x: (rect.left + rect.width / 2) / window.innerWidth,
                    y: (rect.top + rect.height / 2) / window.innerHeight
                },
                colors: ['#4f46e5', '#22d3ee', '#ff8a3d', '#a5b4fc'],
                disableForReducedMotion: true
            });
        });
    })();

    /* --------------------------------------------------------
       Testimonial carousel (homepage)
       -------------------------------------------------------- */
    (function carousel() {
        var rootEl = document.querySelector('[data-carousel]');
        if (!rootEl) return;

        var track = rootEl.querySelector('.carousel-track');
        var slides = Array.prototype.slice.call(rootEl.querySelectorAll('.carousel-slide'));
        var prevBtn = document.querySelector('[data-carousel-prev]');
        var nextBtn = document.querySelector('[data-carousel-next]');
        var dotsWrap = document.querySelector('[data-carousel-dots]');
        if (!track || slides.length < 2) return;

        var index = 0;
        var dots = [];

        // Build dots (ARIA)
        if (dotsWrap) {
            slides.forEach(function (_, i) {
                var dot = document.createElement('button');
                dot.type = 'button';
                dot.className = 'carousel-dot';
                dot.setAttribute('aria-label', 'Go to testimonial ' + (i + 1));
                dot.addEventListener('click', function () { goTo(i); restart(); });
                dotsWrap.appendChild(dot);
                dots.push(dot);
            });
        }

        function goTo(i) {
            index = (i + slides.length) % slides.length;
            track.style.transform = 'translateX(-' + index * 100 + '%)';
            dots.forEach(function (d, di) {
                d.setAttribute('aria-current', di === index ? 'true' : 'false');
            });
            slides.forEach(function (s, si) {
                s.setAttribute('aria-hidden', si === index ? 'false' : 'true');
            });
        }

        function next() { goTo(index + 1); }
        function prev() { goTo(index - 1); }

        if (nextBtn) nextBtn.addEventListener('click', function () { next(); restart(); });
        if (prevBtn) prevBtn.addEventListener('click', function () { prev(); restart(); });

        // Auto-slide with pause-on-hover / pause-on-focus
        var timer = null;
        var paused = false;

        function restart() {
            if (timer) clearInterval(timer);
            if (reduceMotion || paused) return;
            timer = setInterval(function () {
                if (!paused) next();
            }, 5500);
        }

        function pause() { paused = true; if (timer) clearInterval(timer); }
        function resume() { paused = false; restart(); }

        rootEl.addEventListener('mouseenter', pause);
        rootEl.addEventListener('mouseleave', resume);
        rootEl.addEventListener('focusin', pause);
        rootEl.addEventListener('focusout', resume);

        // Touch swipe
        var startX = null;
        rootEl.addEventListener('touchstart', function (e) {
            startX = e.touches[0].clientX;
            pause();
        }, { passive: true });
        rootEl.addEventListener('touchend', function (e) {
            if (startX === null) return;
            var dx = e.changedTouches[0].clientX - startX;
            if (Math.abs(dx) > 45) { dx < 0 ? next() : prev(); }
            startX = null;
            resume();
        }, { passive: true });

        // Keyboard
        rootEl.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') { next(); restart(); }
            if (e.key === 'ArrowLeft') { prev(); restart(); }
        });

        goTo(0);
        restart();
    })();

    /* --------------------------------------------------------
       Flip cards — keyboard + tap toggle (hover handled by CSS)
       -------------------------------------------------------- */
    (function flipCards() {
        document.querySelectorAll('.flip-card').forEach(function (card) {
            var hint = card.querySelector('.flip-hint');
            function toggle() {
                card.classList.toggle('flipped');
                if (hint) {
                    hint.setAttribute('aria-pressed', card.classList.contains('flipped'));
                }
            }
            if (hint) {
                hint.addEventListener('click', function (e) {
                    e.stopPropagation();
                    toggle();
                });
            }
            // Touch devices: tap card body to flip
            card.addEventListener('click', function (e) {
                if (e.target.closest('.flip-hint, a, button')) return;
                if (window.matchMedia('(pointer: coarse)').matches) toggle();
            });
        });
    })();

    /* --------------------------------------------------------
       Tabs — sliding pill (progressive enhancement; pages that
       manage their own ARIA keep working untouched)
       -------------------------------------------------------- */
    (function tabPills() {
        document.querySelectorAll('.tab-list').forEach(function (list) {
            if (list.querySelector('.tab-pill')) return; // already built
            var buttons = list.querySelectorAll('.tab-btn');
            if (buttons.length < 2) return;

            var pill = document.createElement('span');
            pill.className = 'tab-pill';
            pill.setAttribute('aria-hidden', 'true');
            list.appendChild(pill);
            list.classList.add('has-pill');

            function movePill(btn) {
                if (!btn) return;
                pill.style.width = btn.offsetWidth + 'px';
                pill.style.height = btn.offsetHeight + 'px';
                pill.style.transform = 'translate(' + btn.offsetLeft + 'px,' + btn.offsetTop + 'px)';
            }

            function activeBtn() {
                return list.querySelector('[aria-selected="true"]') ||
                    list.querySelector('.tab-active') || buttons[0];
            }

            // Delay until layout settles (fonts/icons)
            requestAnimationFrame(function () { movePill(activeBtn()); });
            window.addEventListener('resize', function () { movePill(activeBtn()); });
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(function () { movePill(activeBtn()); });
            }

            // Observe attribute changes on buttons
            var mo = new MutationObserver(function () { movePill(activeBtn()); });
            buttons.forEach(function (b) {
                mo.observe(b, { attributes: true, attributeFilter: ['aria-selected', 'class'] });
            });

            // Slide the pill to the hovered tab, back to active on leave
            buttons.forEach(function (b) {
                b.addEventListener('mouseenter', function () { movePill(b); });
            });
            list.addEventListener('mouseleave', function () { movePill(activeBtn()); });
        });
    })();

    /* --------------------------------------------------------
       Dashboard — animate progress bars when revealed
       -------------------------------------------------------- */
    (function progressBars() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        var bars = document.querySelectorAll('.progress-bar[data-width]');
        if (!bars.length) return;

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                var bar = entry.target;
                var w = bar.getAttribute('data-width');
                // Reset to 0 (inline markup width is the no-JS fallback),
                // then animate up on the next frame.
                bar.style.transition = 'none';
                bar.style.width = '0';
                void bar.offsetWidth; // commit the reset
                bar.style.transition = '';
                requestAnimationFrame(function () { bar.style.width = w; });
                io.unobserve(bar);
            });
        }, { threshold: 0.4 });

        bars.forEach(function (b) { io.observe(b); });
    })();

    /* --------------------------------------------------------
       (Auth, theme and toast helpers live in js/theme.js and
       js/header.js — motion.js deliberately does not duplicate
       them. This file only owns animation behaviour.)
       -------------------------------------------------------- */
})();
