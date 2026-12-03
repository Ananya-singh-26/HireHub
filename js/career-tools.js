/* ============================================================
   HireHub — Career Advice interactive tools
   ------------------------------------------------------------
   Every resource card on career_advice.html opens a real tool
   through HHModal (js/modal.js): quizzes with scoring, a
   searchable career library, a live resume builder, template
   downloads, a cover-letter generator, persisted checklists,
   an interview question bank and an event RSVP list.

   All state is local (localStorage) — no backend required.
   ============================================================ */
(function () {
    'use strict';

    var LS = {
        linkedin: 'hh_checklist_linkedin',
        interview: 'hh_checklist_interviewday',
        events: 'hh_events_registered'
    };

    function load(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
    }
    function save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
    }

    var modal = null; // active HHModal handle
    var currentQuiz = null; // { onOptionClick, onNavClick } of the open quiz

    /* ========================================================
       1. Quiz engine
       ======================================================== */
    function runQuiz(config) {
        var index = 0;
        var answers = [];
        var scored = [];
        var scores = {};

        config.categories.forEach(function (c) { scores[c.id] = 0; });

        // modal.body persists across opens (one backdrop, reused), so bind
        // delegation exactly once and route to the quiz that is open now.
        currentQuiz = { onOptionClick: onOptionClick, onNavClick: onNavClick };
        if (!modal.body.dataset.quizBound) {
            modal.body.dataset.quizBound = '1';
            modal.body.addEventListener('click', function (e) {
                if (currentQuiz) currentQuiz.onOptionClick(e);
            });
            modal.body.addEventListener('click', function (e) {
                if (currentQuiz) currentQuiz.onNavClick(e);
            });
        }

        function render() {
            if (index >= config.questions.length) return renderResult();

            var q = config.questions[index];
            var pct = Math.round((index / config.questions.length) * 100);

            var html =
                '<div class="quiz-progress"><span style="width:' + pct + '%"></span></div>' +
                '<p class="quiz-count">Question ' + (index + 1) + ' of ' + config.questions.length + '</p>' +
                '<h3 class="quiz-question">' + q.q + '</h3>' +
                '<div class="quiz-options" role="radiogroup" aria-label="' + q.q.replace(/"/g, '&quot;') + '">';

            q.options.forEach(function (opt, i) {
                html +=
                    '<button type="button" class="quiz-option" role="radio" aria-checked="false" data-i="' + i + '">' +
                    '<span class="opt-dot" aria-hidden="true"></span>' +
                    '<span>' + opt.label + '</span>' +
                    '</button>';
            });
            html += '</div>' +
                '<div class="quiz-nav">' +
                (index > 0 ? '<button type="button" class="btn btn-secondary" data-nav="back">Back</button>' : '') +
                '<button type="button" class="btn btn-primary" data-nav="next" disabled>Next</button>' +
                '</div>';

            modal.body.innerHTML = html;

            var nextBtn = modal.body.querySelector('[data-nav="next"]');
            var chosen = answers[index];

            if (chosen !== undefined) {
                var prev = modal.body.querySelector('.quiz-option[data-i="' + chosen + '"]');
                if (prev) prev.setAttribute('aria-checked', 'true');
                nextBtn.disabled = false;
                nextBtn.textContent = index === config.questions.length - 1 ? 'See results' : 'Next';
            }
        }

        function onOptionClick(e) {
            var btn = e.target.closest('.quiz-option');
            if (!btn) return;
            var i = Number(btn.dataset.i);
            answers[index] = i;
            modal.body.querySelectorAll('.quiz-option').forEach(function (o) {
                o.setAttribute('aria-checked', String(o === btn));
            });
            var nextBtn = modal.body.querySelector('[data-nav="next"]');
            if (nextBtn) {
                nextBtn.disabled = false;
                nextBtn.textContent = index === config.questions.length - 1 ? 'See results' : 'Next';
            }
        }

        function onNavClick(e) {
            var nav = e.target.closest('[data-nav]');
            if (!nav) return;
            if (nav.dataset.nav === 'back') {
                index--;
                render();
            } else if (!nav.disabled) {
                if (answers[index] === undefined) return;
                // Score each question exactly once, even on back/forward
                if (!scored[index]) {
                    var weights = config.questions[index].options[answers[index]].weights || {};
                    Object.keys(weights).forEach(function (k) {
                        scores[k] = (scores[k] || 0) + weights[k];
                    });
                    scored[index] = true;
                }
                index++;
                render();
            }
        }

        function renderResult() {
            var total = 0;
            config.categories.forEach(function (c) { total += scores[c.id]; });
            if (total === 0) total = 1;

            var ranked = config.categories.slice().sort(function (a, b) {
                return scores[b.id] - scores[a.id];
            });
            var top = ranked[0];
            var topPct = Math.round((scores[top.id] / total) * 100);

            var html =
                '<div class="quiz-result">' +
                '<div class="result-icon" aria-hidden="true"><i class="fas ' + (config.icon || 'fa-award') + '"></i></div>' +
                '<h3>' + config.resultTitle(top) + '</h3>' +
                '<p class="result-lead">' + config.resultLead(top) + '</p>' +
                '</div>' +
                '<div class="result-bars">';

            ranked.slice(0, 5).forEach(function (c) {
                var pct = Math.round((scores[c.id] / total) * 100);
                html +=
                    '<div class="result-bar-row">' +
                    '<div class="rb-meta"><span>' + c.name + '</span><span>' + pct + '%</span></div>' +
                    '<div class="rb-track"><div class="rb-fill" data-w="' + pct + '"></div></div>' +
                    '</div>';
            });
            html += '</div>';

            if (config.matched) {
                html += '<div class="result-tags">';
                config.matched(top).forEach(function (m) {
                    html += '<span class="tag">' + m + '</span>';
                });
                html += '</div>';
            }

            html +=
                '<div class="modal-actions">' +
                '<button type="button" class="btn btn-secondary" data-restart>Retake quiz</button>' +
                '<button type="button" class="btn btn-primary" data-close>Done</button>' +
                '</div>';

            modal.body.innerHTML = html;

            // Animate bars in on the next frame
            requestAnimationFrame(function () {
                modal.body.querySelectorAll('.rb-fill').forEach(function (fill) {
                    fill.style.width = fill.dataset.w + '%';
                });
            });

            modal.body.querySelector('[data-restart]').addEventListener('click', function () {
                index = 0;
                answers = [];
                scored = [];
                config.categories.forEach(function (c) { scores[c.id] = 0; });
                render();
            });
            modal.body.querySelector('[data-close]').addEventListener('click', function () {
                HHModal.close();
            });
        }

        render();
    }

    var SKILLS_QUIZ = {
        icon: 'fa-star',
        categories: [
            { id: 'comm', name: 'Communication' },
            { id: 'analytic', name: 'Analytical thinking' },
            { id: 'creative', name: 'Creativity' },
            { id: 'technical', name: 'Technical skill' },
            { id: 'lead', name: 'Leadership' },
            { id: 'people', name: 'People skills' }
        ],
        resultTitle: function (top) { return 'Your standout strength: ' + top.name; },
        resultLead: function (top) {
            return 'Lead with this on your resume and in interviews — it is the trait recruiters will remember.';
        },
        matched: function (top) {
            var map = {
                comm: ['Content roles', 'Marketing', 'Customer success', 'Product management'],
                analytic: ['Data analysis', 'Finance', 'QA engineering', 'Research'],
                creative: ['Design', 'Branding', 'Content strategy', 'Frontend UI'],
                technical: ['Software engineering', 'DevOps', 'Data engineering', 'IT support'],
                lead: ['Project management', 'Team lead roles', 'Operations', 'Founder track'],
                people: ['HR & recruiting', 'Sales', 'Account management', 'Teaching & training']
            };
            return map[top.id] || [];
        },
        questions: [
            {
                q: 'A project is falling behind schedule. What do you do first?',
                options: [
                    { label: 'Map the blockers and analyse where time is actually going', weights: { analytic: 2 } },
                    { label: 'Sketch three alternative ways to hit the deadline', weights: { creative: 2 } },
                    { label: 'Call a team huddle and align everyone on priorities', weights: { lead: 2, comm: 1 } },
                    { label: 'Jump in and start clearing tasks myself', weights: { technical: 2 } }
                ]
            },
            {
                q: 'Which compliment would make you proudest?',
                options: [
                    { label: '"You explained that so clearly — everyone got it."', weights: { comm: 2 } },
                    { label: '"You spotted the bug nobody else could find."', weights: { analytic: 2, technical: 1 } },
                    { label: '"Your idea completely changed how we saw the problem."', weights: { creative: 2 } },
                    { label: '"The team performs better when you\'re in the room."', weights: { lead: 2, people: 1 } }
                ]
            },
            {
                q: 'Pick the weekend you would actually enjoy.',
                options: [
                    { label: 'Hosting a dinner and introducing people to each other', weights: { people: 2 } },
                    { label: 'Solving a puzzle, escape room or strategy game', weights: { analytic: 2 } },
                    { label: 'Building or making something from scratch', weights: { technical: 1, creative: 2 } },
                    { label: 'Organising a group trip so everything runs smoothly', weights: { lead: 2 } }
                ]
            },
            {
                q: 'You are writing a report. What do you obsess over?',
                options: [
                    { label: 'Making the story compelling and the wording precise', weights: { comm: 2 } },
                    { label: 'Checking every number against the source data', weights: { analytic: 2 } },
                    { label: 'The layout, charts and overall visual impact', weights: { creative: 2 } },
                    { label: 'Whether it gives the reader clear next actions', weights: { lead: 1, comm: 1, analytic: 1 } }
                ]
            },
            {
                q: 'A colleague is struggling with a task. You…',
                options: [
                    { label: 'Sit with them and explain it step by step', weights: { people: 2, comm: 1 } },
                    { label: 'Automate or script a solution so it never happens again', weights: { technical: 2 } },
                    { label: 'Ask questions until we find the root cause', weights: { analytic: 2 } },
                    { label: 'Reassign the work so each person plays to their strengths', weights: { lead: 2 } }
                ]
            },
            {
                q: 'What kind of praise at work feels most earned?',
                options: [
                    { label: '"This campaign copy is the best we\'ve ever run."', weights: { creative: 2, comm: 1 } },
                    { label: '"Your analysis changed our entire strategy."', weights: { analytic: 2 } },
                    { label: '"Clients specifically asked to work with you again."', weights: { people: 2 } },
                    { label: '"You shipped it early and the whole team learned from you."', weights: { technical: 1, lead: 2 } }
                ]
            }
        ]
    };

    var PERSONALITY_QUIZ = {
        icon: 'fa-compass',
        categories: [
            { id: 'builder', name: 'The Builder' },
            { id: 'creator', name: 'The Creator' },
            { id: 'connector', name: 'The Connector' },
            { id: 'analyst', name: 'The Analyst' }
        ],
        resultTitle: function (top) { return 'You are ' + top.name; },
        resultLead: function (top) {
            var leads = {
                builder: 'You get energy from shipping real things on time. Roles with clear deliverables suit you best.',
                creator: 'You think in possibilities and fresh angles. Environments that reward original ideas will keep you engaged.',
                connector: 'You read people naturally and build trust fast. Relationship-driven roles are your sweet spot.',
                analyst: 'You find the signal in the noise. Roles where rigor and evidence decide the day fit you best.'
            };
            return leads[top.id];
        },
        matched: function (top) {
            var map = {
                builder: ['Project manager', 'Operations lead', 'Civil & mechanical engineering', 'Event production'],
                creator: ['Product designer', 'Content strategist', 'Brand marketer', 'Frontend engineer'],
                connector: ['Recruiter', 'Account executive', 'Customer success manager', 'HR partner'],
                analyst: ['Data scientist', 'Business analyst', 'Financial analyst', 'UX researcher']
            };
            return map[top.id] || [];
        },
        questions: [
            {
                q: 'Your ideal first hour of the workday is…',
                options: [
                    { label: 'Clearing my task list and moving tickets to done', weights: { builder: 2 } },
                    { label: 'Sketching ideas before anyone else is online', weights: { creator: 2 } },
                    { label: 'Checking in with teammates and stakeholders', weights: { connector: 2 } },
                    { label: 'Digging into yesterday\'s data and metrics', weights: { analyst: 2 } }
                ]
            },
            {
                q: 'A meeting goes off the rails. You…',
                options: [
                    { label: 'Pull us back to the agenda and action items', weights: { builder: 2 } },
                    { label: 'Suggest a completely different approach', weights: { creator: 2 } },
                    { label: 'Notice the tension and smooth it out', weights: { connector: 2 } },
                    { label: 'Ask what the data says about the options', weights: { analyst: 2 } }
                ]
            },
            {
                q: 'Which compliment stings the most?',
                options: [
                    { label: '"It\'s fine — nothing to write home about."', weights: { creator: 2, builder: 1 } },
                    { label: '"You don\'t really connect with the team."', weights: { connector: 2 } },
                    { label: '"Your work lacks a bit of rigour."', weights: { analyst: 2 } },
                    { label: '"It arrived late again."', weights: { builder: 2 } }
                ]
            },
            {
                q: 'Pick a side project you would actually finish.',
                options: [
                    { label: 'Renovating a room or building furniture', weights: { builder: 2 } },
                    { label: 'Writing a newsletter or designing a poster series', weights: { creator: 2 } },
                    { label: 'Mentoring a friend through a career change', weights: { connector: 2 } },
                    { label: 'Tracking my finances and optimising an investment plan', weights: { analyst: 2 } }
                ]
            },
            {
                q: 'What does "a good day at work" look like?',
                options: [
                    { label: 'I shipped something tangible', weights: { builder: 2 } },
                    { label: 'I explored an idea nobody had suggested yet', weights: { creator: 2 } },
                    { label: 'I helped someone and they felt it', weights: { connector: 2 } },
                    { label: 'I figured out something everyone else missed', weights: { analyst: 2 } }
                ]
            },
            {
                q: 'How do you make a big decision?',
                options: [
                    { label: 'List the steps, estimate effort, then commit', weights: { builder: 2 } },
                    { label: 'Trust the gut, iterate as I go', weights: { creator: 2 } },
                    { label: 'Talk it through with people I trust', weights: { connector: 2 } },
                    { label: 'Build a pros/cons table with weights', weights: { analyst: 2 } }
                ]
            }
        ]
    };

    /* ========================================================
       2. Career profiles library + industry deep dives
       ======================================================== */
    var CAREERS = [
        { name: 'Frontend Developer', sub: 'Software · Technology',
          facts: { 'Median salary': '₹12 LPA', 'Growth outlook': 'Very strong', 'Entry path': 'Bootcamp or CS degree' },
          body: 'Frontend developers turn designs into fast, accessible interfaces. A typical day mixes coding components, reviewing pull requests, pairing with designers and squashing browser bugs. Strong candidates know React or Vue, care about performance, and write tests.' },
        { name: 'Data Scientist', sub: 'Analytics · Cross-industry',
          facts: { 'Median salary': '₹15 LPA', 'Growth outlook': 'Very strong', 'Entry path': 'Stats/CS degree or portfolio' },
          body: 'Data scientists frame business questions as analyses, clean messy datasets, build models and present findings that change decisions. Python, SQL and clear storytelling matter as much as the modelling itself.' },
        { name: 'Product Designer', sub: 'Design · Technology',
          facts: { 'Median salary': '₹14 LPA', 'Growth outlook': 'Strong', 'Entry path': 'Portfolio of shipped work' },
          body: 'Product designers own flows end-to-end: research, wireframes, prototypes, UI polish and usability tests. Expect close collaboration with engineers and PMs, and a portfolio that shows outcomes — not just pretty screens.' },
        { name: 'Digital Marketing Specialist', sub: 'Marketing · Cross-industry',
          facts: { 'Median salary': '₹7 LPA', 'Growth outlook': 'Strong', 'Entry path': 'Certifications + campaigns run' },
          body: 'Plan and run campaigns across search, social and email, then report on what worked. Day-to-day: keyword research, ad copy, A/B tests, budget tracking and weekly performance readouts.' },
        { name: 'DevOps Engineer', sub: 'Infrastructure · Technology',
          facts: { 'Median salary': '₹16 LPA', 'Growth outlook': 'Very strong', 'Entry path': 'Sysadmin/development background' },
          body: 'Keep releases fast and systems reliable. You will build CI/CD pipelines, manage cloud resources, watch dashboards and automate the boring parts. AWS, Docker, Kubernetes and Terraform are the usual toolkit.' },
        { name: 'UX Researcher', sub: 'Research · Technology',
          facts: { 'Median salary': '₹13 LPA', 'Growth outlook': 'Strong', 'Entry path': 'HCI/Psychology or portfolio' },
          body: 'Plan interviews and usability tests, spot patterns in what users do (and say), and hand teams evidence they can act on. Strong writing and empathy are non-negotiable.' },
        { name: 'Financial Analyst', sub: 'Finance · BFSI',
          facts: { 'Median salary': '₹10 LPA', 'Growth outlook': 'Steady', 'Entry path': 'Commerce/Finance degree + Excel' },
          body: 'Build forecasts, variance analyses and investment memos. A sharp analyst pairs spreadsheet skill with business intuition and communicates recommendations in one crisp page.' },
        { name: 'HR & Talent Partner', sub: 'People · Cross-industry',
          facts: { 'Median salary': '₹8 LPA', 'Growth outlook': 'Steady', 'Entry path': 'HR degree or recruiting start' },
          body: 'Own hiring pipelines, onboarding and employee relations for a business unit. You will source candidates, coach hiring managers, run offer negotiations and keep the culture honest as the team grows.' },
        { name: 'Customer Success Manager', sub: 'Operations · SaaS',
          facts: { 'Median salary': '₹9 LPA', 'Growth outlook': 'Strong', 'Entry path': 'Support/sales background' },
          body: 'Make sure customers get value from the product: onboarding, health checks, QBRs and renewal conversations. Part coach, part consultant, part translator between users and product teams.' },
        { name: 'Content Strategist', sub: 'Content · Marketing',
          facts: { 'Median salary': '₹8 LPA', 'Growth outlook': 'Strong', 'Entry path': 'Writing or SEO portfolio' },
          body: 'Decide what gets published, where and why. Audit existing content, build calendars, define tone, and measure pieces against traffic and conversion goals.' }
    ];

    var INDUSTRIES = [
        { name: 'Information Technology', sub: 'Software, services & product companies',
          body: 'The largest employer of tech talent in India, spanning product startups, IT services and GCC centres. Highest demand: fullstack, data and platform engineers. Tips: contribute to open source, ship a portfolio, and practise system design — interviews go deep there.' },
        { name: 'Healthcare & Life Sciences', sub: 'Hospitals, pharma, health-tech',
          body: 'Growing fast on the back of health-tech, diagnostics expansion and clinical research. Demand spans clinicians, regulatory affairs, bioinformaticians and product people who understand HIPAA-style constraints. Certification carries real weight here.' },
        { name: 'Finance & Banking (BFSI)', sub: 'Banks, insurance, fintech',
          body: 'Hiring across risk, compliance, credit and digital banking. Fintech adds data and engineering roles on top. Excel modelling, NFRM knowledge and certifications like CFA/FRM distinguish candidates.' },
        { name: 'Marketing & Media', sub: 'Agencies, D2C, entertainment',
          body: 'Performance marketing and content roles dominate. Build a track record with real campaigns — even personal projects with numbers attached beat certificates. Short-form video and SEO remain the hottest skills.' },
        { name: 'Manufacturing & Engineering', sub: 'Automotive, industrial, energy',
          body: 'Steady hiring with a growing sustainability and automation edge. CAD, quality systems (ISO/IATF), lean manufacturing and industrial IoT are differentiators. Plant roles value safety mindset highly.' },
        { name: 'Education & EdTech', sub: 'Schools, universities, learning platforms',
          body: 'Curriculum design, instructional design and learning-scientist roles have expanded beyond classrooms. Demonstrable learner outcomes matter more than degrees for product and content roles.' }
    ];

    function rowsHTML(items, type) {
        return items.map(function (item, i) {
            var facts = '';
            if (item.facts) {
                facts = '<div class="row-facts">';
                Object.keys(item.facts).forEach(function (k) {
                    facts += '<span>' + k + ': <strong>' + item.facts[k] + '</strong></span>';
                });
                facts += '</div>';
            }
            return '<details class="tool-row" data-name="' + item.name.toLowerCase() + ' ' +
                (item.sub || '').toLowerCase() + '">' +
                '<summary><span>' + item.name +
                (item.sub ? '<span class="row-sub">' + item.sub + '</span>' : '') +
                '</span><i class="fas fa-chevron-down row-chevron" aria-hidden="true"></i></summary>' +
                '<div class="row-body">' + facts + '<p>' + item.body + '</p>' +
                (type === 'career' ? '<p class="tool-note"><i class="fas fa-lightbulb" aria-hidden="true"></i> ' +
                    'Tip: mirror the keywords from the job description in your resume for this role.</p>' : '') +
                '</div></details>';
        }).join('');
    }

    function openFilteredList(title, intro, items, type) {
        modal = HHModal.open({
            title: title,
            wide: true,
            body:
                '<p class="tool-intro">' + intro + '</p>' +
                '<div class="tool-search"><i class="fas fa-magnifying-glass" aria-hidden="true"></i>' +
                '<label class="sr-only" for="tool-filter">Filter list</label>' +
                '<input id="tool-filter" type="search" placeholder="Filter…" autocomplete="off"></div>' +
                '<div class="tool-list" id="tool-list">' + rowsHTML(items, type) + '</div>' +
                '<p class="tool-list-empty" id="tool-empty" hidden>No matches — try a different word.</p>'
        });

        var input = modal.body.querySelector('#tool-filter');
        var list = modal.body.querySelector('#tool-list');
        var empty = modal.body.querySelector('#tool-empty');
        input.addEventListener('input', function () {
            var term = input.value.trim().toLowerCase();
            var shown = 0;
            list.querySelectorAll('.tool-row').forEach(function (row) {
                var hit = !term || row.dataset.name.indexOf(term) !== -1;
                row.hidden = !hit;
                if (hit) shown++;
            });
            empty.hidden = shown > 0;
        });
        input.focus();
    }

    /* ========================================================
       3. Resume builder — form → live preview → print/download
       ======================================================== */
    function openResumeBuilder() {
        modal = HHModal.open({
            title: 'Interactive Resume Builder',
            wide: true,
            body:
                '<p class="tool-intro">Fill the fields — the preview updates as you type. Print or download when done.</p>' +
                '<div class="builder-layout">' +
                '<form class="builder-form" id="resume-form">' +
                '  <div class="field"><label for="rb-name">Full name</label>' +
                '    <input id="rb-name" type="text" placeholder="Aarav Sharma" autocomplete="name"></div>' +
                '  <div class="field"><label for="rb-role">Professional title</label>' +
                '    <input id="rb-role" type="text" placeholder="Frontend Developer"></div>' +
                '  <div class="field"><label for="rb-contact">Contact line</label>' +
                '    <input id="rb-contact" type="text" placeholder="aarav@example.com · Bengaluru · linkedin.com/in/aarav"></div>' +
                '  <div class="field"><label for="rb-summary">Summary</label>' +
                '    <textarea id="rb-summary" rows="3" placeholder="2–3 lines: who you are, your strongest skill, one measurable win."></textarea></div>' +
                '  <div class="field"><label for="rb-experience">Experience (one role per line)</label>' +
                '    <textarea id="rb-experience" rows="4" placeholder="Frontend Developer, Acme Corp — 2022–present&#10;Cut load time 40% by rebuilding the design system"></textarea></div>' +
                '  <div class="field"><label for="rb-education">Education</label>' +
                '    <input id="rb-education" type="text" placeholder="B.Tech, Computer Science — VTU, 2022"></div>' +
                '  <div class="field"><label for="rb-skills">Skills (comma-separated)</label>' +
                '    <input id="rb-skills" type="text" placeholder="React, TypeScript, CSS, Testing"></div>' +
                '</form>' +
                '<div class="resume-preview" id="resume-preview" aria-live="polite"></div>' +
                '</div>' +
                '<div class="modal-actions">' +
                '  <button type="button" class="btn btn-secondary" id="rb-download"><i class="fas fa-download" aria-hidden="true"></i> Download .txt</button>' +
                '  <button type="button" class="btn btn-secondary" id="rb-print"><i class="fas fa-print" aria-hidden="true"></i> Print / PDF</button>' +
                '  <button type="button" class="btn btn-primary" id="rb-close">Done</button>' +
                '</div>'
        });

        var form = modal.body.querySelector('#resume-form');
        var preview = modal.body.querySelector('#resume-preview');

        function esc(s) {
            return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        }
        function val(id) { return form.querySelector(id).value.trim(); }

        function lines(text) {
            return text.split('\n').map(function (l) { return l.trim(); })
                .filter(Boolean);
        }

        function render() {
            var name = val('#rb-name');
            var role = val('#rb-role');
            var contact = val('#rb-contact');
            var summary = val('#rb-summary');
            var exp = lines(val('#rb-experience'));
            var edu = val('#rb-education');
            var skills = val('#rb-skills').split(',').map(function (s) { return s.trim(); }).filter(Boolean);

            var html = '';
            html += '<h4>' + (esc(name) || '<span class="rp-placeholder">Your name</span>') + '</h4>';
            html += '<div class="rp-role">' + (esc(role) || '<span class="rp-placeholder">Professional title</span>') + '</div>';
            html += '<div class="rp-contact">' + (esc(contact) || '<span class="rp-placeholder">email · city · linkedin</span>') + '</div>';

            html += '<section><h5>Summary</h5><p>' +
                (esc(summary) || '<span class="rp-placeholder">Add a short summary</span>') + '</p></section>';

            html += '<section><h5>Experience</h5>';
            if (exp.length) {
                html += '<ul>' + exp.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
            } else {
                html += '<p class="rp-placeholder">One role per line: title, company, years — then a win with a number.</p>';
            }
            html += '</section>';

            html += '<section><h5>Education</h5><p>' +
                (esc(edu) || '<span class="rp-placeholder">Degree — institution, year</span>') + '</p></section>';

            html += '<section><h5>Skills</h5>';
            if (skills.length) {
                html += '<p>' + skills.map(esc).join(' · ') + '</p>';
            } else {
                html += '<p class="rp-placeholder">Comma-separated, prioritised for the job you want.</p>';
            }
            html += '</section>';

            preview.innerHTML = html;
        }

        function plainText() {
            var out = [];
            out.push(val('#rb-name') || 'Your name');
            out.push(val('#rb-role') || 'Professional title');
            out.push(val('#rb-contact') || 'email · city · linkedin');
            out.push('');
            out.push('SUMMARY');
            out.push(val('#rb-summary') || '—');
            out.push('');
            out.push('EXPERIENCE');
            lines(val('#rb-experience')).forEach(function (l) { out.push('- ' + l); });
            if (!val('#rb-experience')) out.push('-');
            out.push('');
            out.push('EDUCATION');
            out.push(val('#rb-education') || '—');
            out.push('');
            out.push('SKILLS');
            out.push(val('#rb-skills') || '—');
            return out.join('\n');
        }

        form.addEventListener('input', render);
        render();

        modal.body.querySelector('#rb-print').addEventListener('click', function () {
            document.body.classList.add('printing-tool');
            window.print();
        });
        window.addEventListener('afterprint', function () {
            document.body.classList.remove('printing-tool');
        });

        modal.body.querySelector('#rb-download').addEventListener('click', function () {
            downloadText('resume.txt', plainText());
        });
        modal.body.querySelector('#rb-close').addEventListener('click', function () {
            HHModal.close();
        });
    }

    function downloadText(filename, text) {
        var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    /* ========================================================
       4. ATS templates — preview + download
       ======================================================== */
    var TEMPLATES = [
        { name: 'Chronological (recommended for most roles)',
          sub: 'Reverse-chronological · ATS-friendly',
          text: 'NAME\nTitle · email · phone · city\n\nSUMMARY\n3 lines: role, years of experience, key win.\n\nEXPERIENCE\nJob Title, Company — Month Year–Present\n- Achievement with a number (%, ₹, time saved)\n- Achievement with a number\n\nEDUCATION\nDegree — Institution, Year\n\nSKILLS\nSkill, Skill, Skill' },
        { name: 'Functional (skills-first, career changers)',
          sub: 'Skills-grouped · hides gaps',
          text: 'NAME\nTitle · email · phone · city\n\nSUMMARY\n3 lines: transferable value you bring.\n\nSKILLS\nCategory: Skill, Skill, Skill\nCategory: Skill, Skill, Skill\n\nEXPERIENCE\nJob Title, Company — dates\n- 1–2 outcome bullets per role\n\nEDUCATION\nDegree — Institution, Year' },
        { name: 'Combined (student / first job)',
          sub: 'Education + projects up top',
          text: 'NAME\nTitle · email · phone · city\n\nSUMMARY\n2 lines: graduation, focus, one project win.\n\nEDUCATION\nDegree — Institution, Year · CGPA\n\nPROJECTS\nProject name — tech used\n- What it does and the result\n\nEXPERIENCE\nInternship/role — dates\n- 2 bullets with numbers\n\nSKILLS\nSkill, Skill, Skill' }
    ];

    function openTemplates() {
        modal = HHModal.open({
            title: 'ATS-Optimized Templates',
            wide: true,
            body:
                '<p class="tool-intro">Three layouts that parse cleanly in applicant tracking systems. Preview one, then download the plain-text skeleton to paste into your editor.</p>' +
                '<div class="tool-list">' +
                TEMPLATES.map(function (t, i) {
                    return '<details class="tool-row"><summary><span>' + t.name +
                        '<span class="row-sub">' + t.sub + '</span></span>' +
                        '<i class="fas fa-chevron-down row-chevron" aria-hidden="true"></i></summary>' +
                        '<div class="row-body"><div class="letter-output">' +
                        t.text.replace(/&/g, '&amp;').replace(/</g, '&lt;') +
                        '</div><div class="modal-actions">' +
                        '<button type="button" class="btn btn-primary btn-sm" data-tpl="' + i + '">' +
                        '<i class="fas fa-download" aria-hidden="true"></i> Download template</button>' +
                        '</div></div></details>';
                }).join('') +
                '</div>' +
                '<p class="tool-note"><i class="fas fa-circle-info" aria-hidden="true"></i> ' +
                'ATS tips: one column, standard headings, no tables or text boxes, .docx or PDF.</p>'
        });

        modal.body.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-tpl]');
            if (!btn) return;
            var t = TEMPLATES[Number(btn.dataset.tpl)];
            downloadText('template-' + (Number(btn.dataset.tpl) + 1) + '.txt', t.text);
            if (window.showToast) window.showToast('Template downloaded.', 'success');
        });
    }

    /* ========================================================
       5. Cover letter — guide + generator
       ======================================================== */
    function openCoverLetter() {
        modal = HHModal.open({
            title: 'Cover Letter Toolkit',
            wide: true,
            body:
                '<p class="tool-intro"><strong>Read the 4-part structure, then generate a draft below.</strong></p>' +
                '<details class="tool-row" open><summary><span>1 · Opening — name the role and your hook' +
                '<span class="row-sub">One sentence: the role, where you found it, and why this company specifically.</span></span>' +
                '<i class="fas fa-chevron-down row-chevron" aria-hidden="true"></i></summary>' +
                '<div class="row-body"><p>Example: <em>"I\'m applying for the Frontend Developer role at Acme — I\'ve used your product daily for two years and rebuilt our design system last year, cutting page load time by 40%."</em></p>' +
                '<p>Never open with "I am writing to…". Name a company-specific reason: their product, mission or a recent launch.</p></div></details>' +
                '<details class="tool-row"><summary><span>2 · Body — two proof points' +
                '<span class="row-sub">Match their top two requirements with your strongest evidence.</span></span>' +
                '<i class="fas fa-chevron-down row-chevron" aria-hidden="true"></i></summary>' +
                '<div class="row-body"><p>One paragraph per requirement. Structure: claim → context → result with a number. Mirror their keywords so both humans and ATS parse the fit.</p></div></details>' +
                '<details class="tool-row"><summary><span>3 · Close — confidence + call to action' +
                '<span class="row-sub">Reiterate fit in one line and ask for the conversation.</span></span>' +
                '<i class="fas fa-chevron-down row-chevron" aria-hidden="true"></i></summary>' +
                '<div class="row-body"><p>Example: <em>"I\'d love to walk you through how I\'d approach the first 90 days in this role. Are you free for a 20-minute call next week?"</em></p></div></details>' +
                '<details class="tool-row"><summary><span>4 · Format rules that beat the bots' +
                '<span class="row-sub">Length, file name, and the things that get you auto-rejected.</span></span>' +
                '<i class="fas fa-chevron-down row-chevron" aria-hidden="true"></i></summary>' +
                '<div class="row-body"><p>250–350 words, three or four short paragraphs, plain fonts. Save as <strong>YourName-Role-Company.pdf</strong>. Never reuse a generic letter — recruiters spot them in seconds.</p></div></details>' +

                '<h3 style="margin-top: var(--space-5);">Generate your draft</h3>' +
                '<form id="cl-form">' +
                '  <div class="form-grid two-col">' +
                '    <div class="field"><label for="cl-name">Your name</label>' +
                '      <input id="cl-name" type="text" placeholder="Aarav Sharma" autocomplete="name"></div>' +
                '    <div class="field"><label for="cl-role">Role</label>' +
                '      <input id="cl-role" type="text" placeholder="Frontend Developer"></div>' +
                '    <div class="field"><label for="cl-company">Company</label>' +
                '      <input id="cl-company" type="text" placeholder="Acme Corp"></div>' +
                '    <div class="field"><label for="cl-hook">Why this company?</label>' +
                '      <input id="cl-hook" type="text" placeholder="I use your product every day and…"></div>' +
                '  </div>' +
                '  <div class="field"><label for="cl-proof">Your strongest achievement (with a number)</label>' +
                '    <input id="cl-proof" type="text" placeholder="Rebuilt our design system, cutting load time 40%"></div>' +
                '  <div class="field"><label for="cl-skill">A skill they ask for that you have</label>' +
                '    <input id="cl-skill" type="text" placeholder="React + TypeScript"></div>' +
                '</form>' +
                '<div class="letter-output" id="cl-output" aria-live="polite">Your draft will appear here as you type.</div>' +
                '<div class="modal-actions">' +
                '  <button type="button" class="btn btn-secondary" id="cl-copy"><i class="fas fa-copy" aria-hidden="true"></i> Copy</button>' +
                '  <button type="button" class="btn btn-secondary" id="cl-download"><i class="fas fa-download" aria-hidden="true"></i> Download .txt</button>' +
                '  <button type="button" class="btn btn-primary" id="cl-close">Done</button>' +
                '</div>'
        });

        var form = modal.body.querySelector('#cl-form');
        var out = modal.body.querySelector('#cl-output');

        function v(id) { return modal.body.querySelector(id).value.trim(); }

        function draft() {
            var name = v('#cl-name') || '[Your name]';
            var role = v('#cl-role') || '[Role]';
            var company = v('#cl-company') || '[Company]';
            var hook = v('#cl-hook') || '[specific reason you want to join this company]';
            var proof = v('#cl-proof') || '[your strongest achievement, with a number]';
            var skill = v('#cl-skill') || '[skill they ask for]';

            return 'Dear ' + company + ' hiring team,\n\n' +
                'I am excited to apply for the ' + role + ' position at ' + company + '. ' +
                hook.charAt(0).toUpperCase() + hook.slice(1) + '.\n\n' +
                'In my current work, I ' + proof.replace(/\.$/, '') + '. ' +
                'That experience maps directly to what you are looking for — I work fluently with ' +
                skill + ', and I am comfortable owning a problem from spec to shipped result.\n\n' +
                'I would welcome the chance to talk about how I would approach the first 90 days as your ' +
                role + '. Are you free for a short call next week?\n\n' +
                'Thank you for your time,\n' + name;
        }

        function render() {
            out.textContent = draft();
        }

        form.addEventListener('input', render);
        render();

        modal.body.querySelector('#cl-copy').addEventListener('click', function () {
            copyText(draft());
        });
        modal.body.querySelector('#cl-download').addEventListener('click', function () {
            downloadText('cover-letter.txt', draft());
        });
        modal.body.querySelector('#cl-close').addEventListener('click', function () {
            HHModal.close();
        });
    }

    function copyText(text) {
        function done() {
            if (window.showToast) window.showToast('Copied to clipboard.', 'success');
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, fallback);
        } else {
            fallback();
        }
        function fallback() {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
            ta.remove();
        }
    }

    /* ========================================================
       6. Checklists (LinkedIn optimizer, interview day)
       ======================================================== */
    function openChecklist(opts) {
        var saved = load(opts.storageKey, []);

        modal = HHModal.open({
            title: opts.title,
            body:
                '<p class="tool-intro">' + opts.intro + '</p>' +
                '<div class="check-progress">' +
                '  <div class="cp-meta"><span>Progress</span><span id="cp-count">0 / ' + opts.items.length + '</span></div>' +
                '  <div class="cp-track"><div class="cp-fill" id="cp-fill"></div></div>' +
                '</div>' +
                '<div class="check-list">' +
                opts.items.map(function (item, i) {
                    var on = saved.indexOf(i) !== -1;
                    return '<label class="check-item"><input type="checkbox" data-i="' + i + '"' +
                        (on ? ' checked' : '') + '><span>' + item + '</span></label>';
                }).join('') +
                '</div>' +
                '<div class="modal-actions"><button type="button" class="btn btn-primary" id="ck-done">Done</button></div>'
        });

        var boxes = modal.body.querySelectorAll('input[type="checkbox"]');
        var count = modal.body.querySelector('#cp-count');
        var fill = modal.body.querySelector('#cp-fill');

        function update() {
            var checked = [];
            boxes.forEach(function (b, i) { if (b.checked) checked.push(i); });
            save(opts.storageKey, checked);
            count.textContent = checked.length + ' / ' + boxes.length;
            fill.style.width = Math.round((checked.length / boxes.length) * 100) + '%';
            if (checked.length === boxes.length && window.showToast) {
                window.showToast('Checklist complete — nice work!', 'success');
            }
        }

        boxes.forEach(function (b) { b.addEventListener('change', update); });
        update();
        modal.body.querySelector('#ck-done').addEventListener('click', function () {
            HHModal.close();
        });
    }

    /* ========================================================
       7. Events (Community tab) — inline, RSVP persisted
       ======================================================== */
    var EVENTS = [
        { id: 'ev1', day: '12', mon: 'Dec', title: 'Remote Work AMA', meta: 'Online · 6:00 PM IST · with hiring managers from 5 companies' },
        { id: 'ev2', day: '18', mon: 'Dec', title: 'Resume Clinic', meta: 'Online · 5:00 PM IST · live resume teardowns, bring yours' },
        { id: 'ev3', day: '06', mon: 'Jan', title: 'Design Systems Meetup', meta: 'Bengaluru · 11:00 AM IST · in-person networking' },
        { id: 'ev4', day: '15', mon: 'Jan', title: 'Negotiation Workshop', meta: 'Online · 7:00 PM IST · practise offer conversations live' }
    ];

    function mountEvents() {
        var host = document.getElementById('events-list');
        if (!host) return;

        var registered = load(LS.events, []);

        function render() {
            host.innerHTML = EVENTS.map(function (ev) {
                var on = registered.indexOf(ev.id) !== -1;
                return '<div class="event-row">' +
                    '<div class="event-date" aria-hidden="true"><strong>' + ev.day + '</strong><span>' + ev.mon + '</span></div>' +
                    '<div class="event-info"><h4>' + ev.title + '</h4><p>' + ev.meta + '</p></div>' +
                    '<button type="button" class="btn btn-sm ' + (on ? 'btn-secondary registered' : 'btn-primary') +
                    '" data-ev="' + ev.id + '" aria-pressed="' + on + '">' +
                    (on ? '<i class="fas fa-check" aria-hidden="true"></i> Registered' : 'Register') +
                    '</button></div>';
            }).join('');
        }

        host.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-ev]');
            if (!btn) return;
            var id = btn.dataset.ev;
            var i = registered.indexOf(id);
            if (i === -1) {
                registered.push(id);
                if (window.showToast) window.showToast('You\'re registered — we\'ll remind you.', 'success');
            } else {
                registered.splice(i, 1);
                if (window.showToast) window.showToast('Registration cancelled.', 'success');
            }
            save(LS.events, registered);
            render();
        });

        render();
    }

    /* ========================================================
       8. Wire the cards
       ======================================================== */
    var TOOLS = {
        'skills-quiz': function () {
            modal = HHModal.open({ title: 'Skills & Strengths Quiz', wide: true, body: '' });
            runQuiz(SKILLS_QUIZ);
        },
        'personality-quiz': function () {
            modal = HHModal.open({ title: 'Interest & Personality Profiler', wide: true, body: '' });
            runQuiz(PERSONALITY_QUIZ);
        },
        'career-library': function () {
            openFilteredList('Career Profiles Library',
                'Day-in-the-life, salary and entry path for popular roles. Filter to find yours.',
                CAREERS, 'career');
        },
        'industries': function () {
            openFilteredList('Industry Deep Dives',
                'Where the jobs are, what they pay attention to, and how to break in.',
                INDUSTRIES, 'industry');
        },
        'resume-builder': openResumeBuilder,
        'templates': openTemplates,
        'cover-letter': openCoverLetter,
        'linkedin-checklist': function () {
            openChecklist({
                title: 'LinkedIn Profile Optimization',
                intro: 'Work down the list — your progress is saved on this device.',
                storageKey: LS.linkedin,
                items: [
                    'Professional headshot (not a selfie crop) as your photo',
                    'Headline that says what you do for whom — not just your job title',
                    'Custom URL (linkedin.com/in/yourname)',
                    '"About" section written in first person, 3–4 short paragraphs',
                    'Featured section with 2–3 work samples or posts',
                    'Every role has 2–3 achievement bullets with numbers',
                    'Skills section reordered so top 3 match your target jobs',
                    'At least 1 recommendation from a colleague or manager',
                    'Open-to-Work set to the roles you actually want',
                    'Featured keywords mirrored from 3 job descriptions you want'
                ]
            });
        },
        'interview-qa': function () {
            openFilteredList('Interview Question Bank',
                'The questions that show up in almost every interview — with what a strong answer contains.',
                [
                    { name: 'Tell me about yourself', sub: 'Opening question · 90 seconds',
                      body: 'Present → past → future. Who you are now, the relevant experience that got you here, and why this role is the logical next step. Keep it under two minutes and end by turning it back to them.' },
                    { name: 'Why this company?', sub: 'Motivation question',
                      body: 'Show you did homework: name a product detail, a mission statement line or a recent launch — then connect it to what you want to do. Generic answers ("good culture") read as generic interest.' },
                    { name: 'Greatest weakness', sub: 'Self-awareness question',
                      body: 'A real, non-fatal weakness + the concrete steps you are taking. "I used to avoid public speaking, so I joined a meetup and now run our demo days" beats "I\'m a perfectionist".' },
                    { name: 'Describe a conflict with a teammate', sub: 'Behavioural · STAR method',
                      body: 'Situation (one line), Task (your responsibility), Action (what YOU did — use "I", not "we"), Result (outcome + what you learned). Pick a real conflict that ended well.' },
                    { name: 'Where do you see yourself in 5 years?', sub: 'Trajectory question',
                      body: 'Show ambition that fits the seat you are applying for: deepening expertise here, eventually owning larger scope. Avoid "your job" — it reads as a threat, not a goal.' },
                    { name: 'Tell me about a time you failed', sub: 'Behavioural · resilience',
                      body: 'Own it without deflection, explain the fix, and quantify what changed after. The interviewer is checking accountability, not perfection.' },
                    { name: 'Do you have any questions for us?', sub: 'Closing question',
                      body: 'Always have three: How do you measure success in this role in the first 90 days? What does the team\'s biggest current challenge look like? Why did you join? Never say "no".' },
                    { name: 'Why are you leaving your current job?', sub: 'Transition question',
                      body: 'Frame it as moving toward something, not running from something. Growth, scope, or the specific problem you want to solve — never past managers or salary complaints.' }
                ], 'qa');
        },
        'star-guide': function () {
            openFilteredList('STAR Method Guide',
                'The structure behind every strong behavioural answer — four steps, one story.',
                [
                    { name: 'S — Situation', sub: 'Set the scene in one sentence',
                      body: 'Give only the context needed to understand the story: where you worked, what the project was. One sentence. Interviews are short — spend the time on actions and results.' },
                    { name: 'T — Task', sub: 'Your specific responsibility',
                      body: 'What were YOU accountable for? This is where "we" becomes "I". If the team owned it, clarify your slice: "I was responsible for the migration itself."' },
                    { name: 'A — Action', sub: 'What you actually did — the longest part',
                      body: 'Two to four steps, in order, with your reasoning visible: "I first analysed the logs, found the retries, then…" This is where the interviewer sees how you think.' },
                    { name: 'R — Result', sub: 'End with a number and a learning',
                      body: 'Quantify where you can: time saved, revenue moved, errors cut. Close with what you would do differently — it signals reflection, not bragging.' },
                    { name: 'Building your story bank', sub: 'Prepare 5 stories, answer 20 questions',
                      body: 'Prepare five versatile stories: a conflict, a failure, a deadline crunch, a leadership moment, a measurable win. With tweaks, those five cover most behavioural rounds.' }
                ], 'star');
        },
        'interview-day': function () {
            openChecklist({
                title: 'Interview Day Checklist',
                intro: 'Tick these off before and during — saved on this device.',
                storageKey: LS.interview,
                items: [
                    'Research the company: product, funding, recent news (30 min)',
                    'Re-read the job description and star your matching experiences',
                    'Prepare 5 STAR stories covering conflict, failure, crunch, leadership, win',
                    'Test your tech: camera, mic, internet, charged laptop',
                    'Set up the room: lighting in front of you, quiet door, water nearby',
                    'Have the job description + your resume open in another window',
                    'Prepare 3 questions to ask the interviewer',
                    'Log in 5 minutes early — not 30, not at the buzzer',
                    'After: send a thank-you note within 24 hours'
                ]
            });
        },
        'negotiation': function () {
            openFilteredList('Offer & Salary Negotiation Playbook',
                'How to research, anchor and close — without souring the offer.',
                [
                    { name: 'Step 1 · Research your number', sub: 'Before they ever ask',
                      body: 'Check Levels.fyi, Glassdoor and Ambition Box for your role + city + experience. Take the range, pick your target at roughly the 75th percentile, and set a walk-away floor 15% below it.' },
                    { name: 'Step 2 · Never name first (if you can help it)', sub: 'Anchoring',
                      body: 'If pressed: "I\'m sure the package is competitive for this level — could you share the band?" When you must give a number, give a range anchored at your target as the low end.' },
                    { name: 'Step 3 · Negotiate the whole package', sub: 'Base is not everything',
                      body: 'Base, bonus, equity/ESOPs, signing bonus, review timeline, remote days, learning budget. A signing bonus is often the easiest yes — budgets exist for it specifically.' },
                    { name: 'Step 4 · Always respond, never accept on the spot', sub: 'The script',
                      body: '"Thank you — I\'m excited. I\'d like a day to review the full package and come back with any questions." Then reply with one clear counter and the evidence behind it.' },
                    { name: 'Step 5 · Get it in writing', sub: 'Before you resign',
                      body: 'Confirm title, CTC split, joining date, bonus conditions and any verbal promises in the offer letter. Verbal goodwill is not a contract.' }
                ], 'neg');
        },
        'offer-compare': openOfferCompare
    };

    /* ========================================================
       9. Offer comparison calculator
       ======================================================== */
    function openOfferCompare() {
        modal = HHModal.open({
            title: 'Offer Comparison Calculator',
            wide: true,
            body:
                '<p class="tool-intro">Enter both offers — totals and the verdict update as you type.</p>' +
                '<div class="builder-layout">' +
                '<form id="oc-form">' +
                '  <h3>Offer A</h3>' +
                '  <div class="form-grid two-col">' +
                '    <div class="field"><label for="oc-a-base">Base (₹/year)</label>' +
                '      <input id="oc-a-base" type="number" min="0" inputmode="numeric" placeholder="1200000"></div>' +
                '    <div class="field"><label for="oc-a-bonus">Bonus (₹/year)</label>' +
                '      <input id="oc-a-bonus" type="number" min="0" inputmode="numeric" placeholder="100000"></div>' +
                '    <div class="field"><label for="oc-a-equity">Equity (₹/year)</label>' +
                '      <input id="oc-a-equity" type="number" min="0" inputmode="numeric" placeholder="0"></div>' +
                '    <div class="field"><label for="oc-a-extra">Other benefits (₹/year)</label>' +
                '      <input id="oc-a-extra" type="number" min="0" inputmode="numeric" placeholder="50000"></div>' +
                '  </div>' +
                '  <h3>Offer B</h3>' +
                '  <div class="form-grid two-col">' +
                '    <div class="field"><label for="oc-b-base">Base (₹/year)</label>' +
                '      <input id="oc-b-base" type="number" min="0" inputmode="numeric" placeholder="1350000"></div>' +
                '    <div class="field"><label for="oc-b-bonus">Bonus (₹/year)</label>' +
                '      <input id="oc-b-bonus" type="number" min="0" inputmode="numeric" placeholder="80000"></div>' +
                '    <div class="field"><label for="oc-b-equity">Equity (₹/year)</label>' +
                '      <input id="oc-b-equity" type="number" min="0" inputmode="numeric" placeholder="150000"></div>' +
                '    <div class="field"><label for="oc-b-extra">Other benefits (₹/year)</label>' +
                '      <input id="oc-b-extra" type="number" min="0" inputmode="numeric" placeholder="100000"></div>' +
                '  </div>' +
                '</form>' +
                '<div id="oc-result" aria-live="polite"></div>' +
                '</div>' +
                '<div class="modal-actions"><button type="button" class="btn btn-primary" id="oc-close">Done</button></div>'
        });

        var form = modal.body.querySelector('#oc-form');
        var result = modal.body.querySelector('#oc-result');

        function n(id) {
            var el = modal.body.querySelector(id);
            return el && el.value ? Math.max(0, Number(el.value)) : 0;
        }
        function inr(v) {
            if (v >= 10000000) return '₹' + (v / 10000000).toFixed(2) + ' Cr';
            if (v >= 100000) return '₹' + (v / 100000).toFixed(2) + ' L';
            return '₹' + v.toLocaleString('en-IN');
        }

        function render() {
            var a = n('#oc-a-base') + n('#oc-a-bonus') + n('#oc-a-equity') + n('#oc-a-extra');
            var b = n('#oc-b-base') + n('#oc-b-bonus') + n('#oc-b-equity') + n('#oc-b-extra');

            if (!a && !b) {
                result.innerHTML = '<p class="tool-note"><i class="fas fa-circle-info" aria-hidden="true"></i> ' +
                    'Enter at least one offer to see the comparison.</p>';
                return;
            }

            var winner = a === b ? null : (a > b ? 'A' : 'B');
            var diff = Math.abs(a - b);

            var rows = [
                ['Offer A total', a, winner === 'A'],
                ['Offer B total', b, winner === 'B']
            ];

            var html = '<div class="result-bars">';
            rows.forEach(function (r) {
                var pct = Math.max(a, b) ? Math.round((r[1] / Math.max(a, b)) * 100) : 0;
                html += '<div class="result-bar-row">' +
                    '<div class="rb-meta"><span>' + r[0] + (r[2] ? ' ✓' : '') + '</span><span>' + inr(r[1]) + '</span></div>' +
                    '<div class="rb-track"><div class="rb-fill" data-w="' + pct + '"></div></div></div>';
            });
            html += '</div>';

            if (winner) {
                html += '<p class="tool-note" style="margin-top: var(--space-4);">' +
                    '<i class="fas fa-trophy" aria-hidden="true"></i> <strong>Offer ' + winner + ' is ahead by ' +
                    inr(diff) + '/year</strong> on pure cash. Weigh equity risk, growth path and work-life fit before deciding.</p>';
            } else if (a && b) {
                html += '<p class="tool-note" style="margin-top: var(--space-4);">' +
                    '<i class="fas fa-scale-balanced" aria-hidden="true"></i> Both offers are equal in total value — ' +
                    'decide on role scope, manager and growth.</p>';
            }

            result.innerHTML = html;
            requestAnimationFrame(function () {
                result.querySelectorAll('.rb-fill').forEach(function (f) {
                    f.style.width = f.dataset.w + '%';
                });
            });
        }

        form.addEventListener('input', render);
        render();
        modal.body.querySelector('#oc-close').addEventListener('click', function () {
            HHModal.close();
        });
    }

    /* ========================================================
       10. Boot
       ======================================================== */
    document.addEventListener('DOMContentLoaded', function () {
        document.addEventListener('click', function (e) {
            var trigger = e.target.closest('[data-tool]');
            if (!trigger) return;
            e.preventDefault();
            var tool = TOOLS[trigger.dataset.tool];
            if (tool) tool();
        });
        mountEvents();
    });
})();
