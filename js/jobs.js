/* ============================================================
   HireHub — homepage jobs: search, filter, apply, bookmarks
   ------------------------------------------------------------
   - Hero search + suggestion chips + category chips filter the
     featured-jobs grid live (with count, clear + empty state).
   - Header search on any page redirects to index.html?q=…
     and the filter applies on load.
   - "Apply now" opens a real application dialog; submissions
     persist in localStorage and the button locks to "Applied".
   - Bookmarks persist across refreshes.
   - "View all jobs" opens the full searchable job board.

   No backend required; all state is local.
   ============================================================ */
(function () {
    'use strict';

    var LS_SAVED = 'hh_saved_jobs';
    var LS_APPS = 'hh_applications';

    function load(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
    }
    function save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
    }

    function slug(s) {
        return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }

    /* --------------------------------------------------------
       Job data — the 6 featured cards + 6 more for the board
       -------------------------------------------------------- */
    var MORE_JOBS = [
        { title: 'React Native Developer', company: 'BrightPath Apps', location: 'Remote, India',
          type: 'Full-time', pay: '₹14–18 LPA', tags: ['React Native', 'Mobile', 'TypeScript'],
          desc: 'Ship iOS and Android features from one codebase for a 2M-user product.' },
        { title: 'Technical Writer', company: 'Documint', location: 'Pune, MH · Hybrid',
          type: 'Part-time', pay: '₹6–8 LPA', tags: ['Documentation', 'API', 'Editing'],
          desc: 'Turn engineering specs into docs developers actually enjoy reading.' },
        { title: 'Growth Marketing Intern', company: 'InnovateX', location: 'Remote',
          type: 'Internship', pay: '₹25k/month', tags: ['SEO', 'Analytics', 'Entry level'],
          desc: 'Run experiments across SEO and email — mentored, with a return-offer track.' },
        { title: 'QA Automation Engineer', company: 'CloudNative Solutions', location: 'Austin, TX · Remote',
          type: 'Contract', pay: '$45–60/hr', tags: ['Cypress', 'CI/CD', 'Testing'],
          desc: 'Own the automated test suite for a Kubernetes platform team.' },
        { title: 'People Operations Lead', company: 'Creative Minds Agency', location: 'New York, NY',
          type: 'Full-time', pay: '$95–120k', tags: ['HR', 'Culture', 'Operations'],
          desc: 'Build the systems that keep a 120-person agency growing happily.' },
        { title: 'Junior Data Analyst', company: 'Data Insights Corp', location: 'Bengaluru, KA',
          type: 'Full-time', pay: '₹7–9 LPA', tags: ['SQL', 'Tableau', 'Entry level'],
          desc: 'Dashboards, weekly insights and your first taste of stakeholder work.' }
    ];

    /* --------------------------------------------------------
       Card extraction
       -------------------------------------------------------- */
    function cardData(card) {
        var title = (card.querySelector('h3') || {}).textContent || '';
        var metas = card.querySelectorAll('.job-meta');
        var company = metas[0] ? metas[0].textContent.trim() : '';
        var metaLine = metas[1] ? metas[1].textContent.replace(/\s+/g, ' ').trim() : '';
        var tags = Array.prototype.map.call(card.querySelectorAll('.tag'), function (t) {
            return t.textContent.trim();
        });
        return {
            id: slug(title),
            title: title.trim(),
            company: company,
            meta: metaLine,
            tags: tags,
            keywords: card.dataset.keywords || '',
            el: card
        };
    }

    var grid = document.querySelector('.job-grid');
    var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll('.job-card')).map(cardData) : [];

    function haystack(j) {
        return [j.title, j.company, j.meta, j.tags.join(' '), j.keywords, j.desc || '']
            .join(' ').toLowerCase();
    }

    /* --------------------------------------------------------
       Filter UI: note + clear + empty state
       -------------------------------------------------------- */
    var note = null;
    var emptyState = null;

    function ensureUI() {
        if (!grid || note) return;
        note = document.createElement('div');
        note.className = 'search-results-note';
        note.setAttribute('role', 'status');
        note.innerHTML = '<span id="search-note-text"></span>' +
            '<button type="button" class="clear-search">Clear search</button>';
        grid.parentNode.insertBefore(note, grid);

        emptyState = document.createElement('div');
        emptyState.className = 'search-empty';
        emptyState.innerHTML =
            '<i class="fas fa-magnifying-glass" aria-hidden="true"></i>' +
            '<strong>No featured jobs match that search.</strong>' +
            '<p>Try a broader keyword — or clear the search to see all ' + cards.length + ' roles.</p>';
        grid.appendChild(emptyState);

        note.querySelector('.clear-search').addEventListener('click', function () {
            clearSearch();
        });
    }

    function applyFilter(query) {
        ensureUI();
        if (!grid) return;

        var tokens = (query || '').toLowerCase().split(/\s+/).filter(Boolean);
        var shown = 0;

        cards.forEach(function (j) {
            var text = haystack(j);
            var hit = tokens.every(function (t) { return text.indexOf(t) !== -1; });
            j.el.classList.toggle('filtered-out', !hit);
            if (hit) shown++;
        });

        if (!tokens.length) {
            note.classList.remove('show');
            emptyState.classList.remove('show');
            return;
        }

        note.classList.add('show');
        note.querySelector('#search-note-text').textContent =
            shown + ' of ' + cards.length + ' featured jobs match "' + query.trim() + '"';
        emptyState.classList.toggle('show', shown === 0);
    }

    function clearSearch() {
        var kw = document.getElementById('hero-job-title');
        var loc = document.getElementById('hero-location');
        if (kw) kw.value = '';
        if (loc) loc.value = '';
        applyFilter('');
        if (kw) kw.focus();
    }

    /* --------------------------------------------------------
       Bookmarks — persisted
       -------------------------------------------------------- */
    function setBookmark(btn, on) {
        btn.setAttribute('aria-pressed', String(on));
        var icon = btn.querySelector('i');
        if (icon) icon.className = on ? 'fas fa-bookmark' : 'far fa-bookmark';
    }

    function initBookmarks() {
        var saved = load(LS_SAVED, []);
        document.querySelectorAll('.save-btn').forEach(function (btn) {
            var id = slug(btn.getAttribute('aria-label') || '').replace(/^save-/, '');
            if (saved.indexOf(id) !== -1) setBookmark(btn, true);

            btn.addEventListener('click', function () {
                var nowOn = btn.getAttribute('aria-pressed') !== 'true';
                setBookmark(btn, nowOn);
                var list = load(LS_SAVED, []);
                var i = list.indexOf(id);
                if (nowOn && i === -1) {
                    list.push(id);
                    if (window.showToast) window.showToast('Saved to your bookmarks.', 'success');
                } else if (!nowOn && i !== -1) {
                    list.splice(i, 1);
                    if (window.showToast) window.showToast('Removed from bookmarks.', 'success');
                }
                save(LS_SAVED, list);
            });
        });
    }

    /* --------------------------------------------------------
       Apply flow — dialog → persisted "Applied" state
       -------------------------------------------------------- */
    function markApplied(btn) {
        btn.classList.add('applied');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Applied';
    }

    function openApply(job) {
        var modal = HHModal.open({
            title: 'Apply: ' + job.title,
            body:
                '<div class="booking-summary">' +
                '  <strong>' + job.title + '</strong>' +
                '  <span class="tag">' + job.company + '</span>' +
                '</div>' +
                '<p class="tool-intro">One application, saved on this device. ' +
                'Connect the backend to deliver it to the hiring team.</p>' +
                '<form id="apply-form" novalidate>' +
                '  <div class="field"><label for="ap-name">Full name</label>' +
                '    <input id="ap-name" type="text" autocomplete="name" required>' +
                '    <span class="field-error">Please enter your name.</span></div>' +
                '  <div class="field"><label for="ap-email">Email</label>' +
                '    <input id="ap-email" type="email" autocomplete="email" placeholder="you@example.com" required>' +
                '    <span class="field-error">Enter a valid email address.</span></div>' +
                '  <div class="field"><label for="ap-note">Why you\'re a great fit <span class="muted">(optional)</span></label>' +
                '    <textarea id="ap-note" rows="3" placeholder="One or two lines — a win with a number beats a paragraph."></textarea></div>' +
                '</form>' +
                '<div class="modal-actions">' +
                '  <button type="button" class="btn btn-secondary" id="ap-cancel">Cancel</button>' +
                '  <button type="button" class="btn btn-primary" id="ap-submit">Submit application</button>' +
                '</div>'
        });

        var form = modal.body.querySelector('#apply-form');

        function invalid(input, bad) {
            input.closest('.field').classList.toggle('has-error', bad);
            input.setAttribute('aria-invalid', bad ? 'true' : 'false');
        }

        form.addEventListener('input', function (e) {
            var f = e.target.closest('.field');
            if (f && f.classList.contains('has-error')) {
                f.classList.remove('has-error');
                e.target.setAttribute('aria-invalid', 'false');
            }
        });

        modal.body.querySelector('#ap-cancel').addEventListener('click', function () {
            HHModal.close();
        });

        modal.body.querySelector('#ap-submit').addEventListener('click', function () {
            var name = modal.body.querySelector('#ap-name');
            var email = modal.body.querySelector('#ap-email');
            var nameBad = !name.value.trim();
            var emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());

            invalid(name, nameBad);
            invalid(email, emailBad);
            if (nameBad) return name.focus();
            if (emailBad) return email.focus();

            var apps = load(LS_APPS, []);
            apps.unshift({
                job: job.id,
                title: job.title,
                company: job.company,
                name: name.value.trim(),
                email: email.value.trim(),
                note: modal.body.querySelector('#ap-note').value.trim(),
                at: new Date().toISOString()
            });
            save(LS_APPS, apps);

            var btn = job.el.querySelector('.apply-button');
            if (btn) markApplied(btn);

            modal.body.innerHTML =
                '<div class="booking-done">' +
                '  <div class="result-icon" aria-hidden="true"><i class="fas fa-paper-plane"></i></div>' +
                '  <h3>Application submitted</h3>' +
                '  <p class="tool-intro">' + job.title + ' at ' + job.company + '</p>' +
                '  <p class="tool-note"><i class="fas fa-circle-info" aria-hidden="true"></i> ' +
                '  Saved on this device. Once the backend is live, this posts to your applications API.</p>' +
                '</div>' +
                '<div class="modal-actions">' +
                '  <button type="button" class="btn btn-primary" id="ap-done">Done</button>' +
                '</div>';

            if (window.showToast) window.showToast('Application to ' + job.title + ' submitted.', 'success');
            if (window.confetti && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                window.confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
            }

            modal.body.querySelector('#ap-done').addEventListener('click', function () {
                HHModal.close();
            });
        });
    }

    function initApply() {
        var apps = load(LS_APPS, []);
        var appliedIds = apps.map(function (a) { return a.job; });

        cards.forEach(function (j) {
            var btn = j.el.querySelector('.apply-button');
            if (!btn) return;
            if (appliedIds.indexOf(j.id) !== -1) markApplied(btn);
            btn.addEventListener('click', function () {
                if (btn.disabled) return;
                openApply(j);
            });
        });
    }

    /* --------------------------------------------------------
       Full job board ("View all jobs")
       -------------------------------------------------------- */
    function openBoard() {
        var all = cards.map(function (j) {
            return {
                title: j.title, company: j.company, location: j.meta,
                type: '', pay: '', tags: j.tags, desc: ''
            };
        }).concat(MORE_JOBS);

        var modal = HHModal.open({
            title: 'All Jobs',
            wide: true,
            body:
                '<p class="tool-intro">' + all.length + ' open roles — filter to find yours.</p>' +
                '<div class="tool-search"><i class="fas fa-magnifying-glass" aria-hidden="true"></i>' +
                '<label class="sr-only" for="board-filter">Filter jobs</label>' +
                '<input id="board-filter" type="search" placeholder="Title, company, skill…" autocomplete="off"></div>' +
                '<div class="tool-list" id="board-list"></div>' +
                '<p class="tool-list-empty" id="board-empty" hidden>No roles match that filter.</p>'
        });

        var list = modal.body.querySelector('#board-list');
        var empty = modal.body.querySelector('#board-empty');
        var input = modal.body.querySelector('#board-filter');

        function render() {
            var term = input.value.trim().toLowerCase();
            var shown = 0;
            list.innerHTML = all.map(function (j) {
                var text = (j.title + ' ' + j.company + ' ' + j.location + ' ' +
                    j.tags.join(' ')).toLowerCase();
                if (term && text.indexOf(term) === -1) return '';
                shown++;
                return '<div class="tool-row"><div class="row-body">' +
                    '<strong>' + j.title + '</strong>' +
                    '<span class="row-sub">' + j.company + ' · ' + j.location +
                    (j.pay ? ' · ' + j.pay : '') + '</span>' +
                    (j.desc ? '<p>' + j.desc + '</p>' : '') +
                    '<div class="job-tags">' + j.tags.map(function (t) {
                        return '<span class="tag">' + t + '</span>';
                    }).join('') + '</div>' +
                    '</div></div>';
            }).join('');
            empty.hidden = shown > 0;
        }

        input.addEventListener('input', render);
        render();
        input.focus();
    }

    /* --------------------------------------------------------
       Boot
       -------------------------------------------------------- */
    document.addEventListener('DOMContentLoaded', function () {
        ensureUI();
        initBookmarks();
        initApply();

        // Hero search — real filtering
        var heroForm = document.querySelector('.hero-search');
        if (heroForm) {
            heroForm.addEventListener('submit', function (e) {
                e.preventDefault();
                var kw = document.getElementById('hero-job-title').value;
                var loc = document.getElementById('hero-location').value;
                var q = [kw, loc].filter(Boolean).join(' ');
                applyFilter(q);
                document.getElementById('featured-jobs').scrollIntoView({ behavior: 'smooth' });
            });
        }

        // Suggestion chips fill the keyword field and run the search
        document.querySelectorAll('.suggestion-chip').forEach(function (chip) {
            chip.addEventListener('click', function () {
                var kw = document.getElementById('hero-job-title');
                if (kw) kw.value = chip.textContent.trim();
                applyFilter(chip.textContent.trim());
                document.getElementById('featured-jobs').scrollIntoView({ behavior: 'smooth' });
            });
        });

        // Category chips filter the grid too
        document.querySelectorAll('.section .marquee .chip').forEach(function (chip) {
            chip.addEventListener('click', function (e) {
                e.preventDefault();
                var label = chip.textContent.trim();
                applyFilter(label);
                document.getElementById('featured-jobs').scrollIntoView({ behavior: 'smooth' });
            });
        });

        // View all jobs → full board
        var viewAll = document.querySelector('a.btn[href="#"][data-view-all]');
        if (viewAll) {
            viewAll.addEventListener('click', function (e) {
                e.preventDefault();
                openBoard();
            });
        }

        // Deep link: index.html?q=… (used by the header search site-wide)
        var params = new URLSearchParams(window.location.search);
        var q = params.get('q');
        if (q) {
            var kw = document.getElementById('hero-job-title');
            if (kw) kw.value = q;
            applyFilter(q);
            var target = document.getElementById('featured-jobs');
            if (target) target.scrollIntoView({ behavior: 'smooth' });
        }
    });
})();
