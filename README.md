<p align="center">
  <img src="assets/icons/HireHub-logo.svg" alt="HireHub" width="220" />
</p>

<h1 align="center">HireHub</h1>

<p align="center">
  A modern job portal — static HTML, CSS and vanilla JavaScript.<br />
  No build step, no framework, no dependencies to install.
</p>

<p align="center">
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-project-structure">Structure</a> ·
  <a href="#-backend-integration">Backend</a>
</p>

---

## ✨ Showcase

**1 · Homepage — live job search**

Type a keyword (or tap a suggestion/category chip) and the featured grid filters instantly, with a match count, a clear button and an empty state. Applying opens a real dialog; bookmarks and applications persist across refreshes.

<p align="center">
  <img src="assets/showcase/hero-search.svg" alt="Animated demo of the HireHub hero search filtering job cards" width="760" />
</p>

**2 · Career tools — in-page modals**

Every Career Advice card opens a working tool: scored quizzes with progress and animated result bars, a live resume builder with print, checklists, calculators and more — all through one accessible modal engine (focus trap, Esc/backdrop close, focus restore).

<p align="center">
  <img src="assets/showcase/tools-modal.svg" alt="Animated demo of the skills quiz modal with progress bar and result bars" width="760" />
</p>

**3 · Architecture — shared layer, local state**

One modal engine + page-specific tool scripts. State lives in `localStorage` today; swapping in the real API later means replacing a handful of storage helpers — the markup and contracts stay identical.

<p align="center">
  <img src="assets/showcase/persistence-flow.svg" alt="Diagram: pages feed a shared tool layer that persists state in localStorage, with a pending backend API" width="760" />
</p>

---

## 🚀 Quick start

Serve over HTTP (the header/footer are fetched includes, so `file://` won't work):

```bash
git clone https://github.com/Ananya-singh-26/HireHub.git
cd HireHub
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

> Any static server works — `npx serve`, Live Server, nginx, GitHub Pages…

---

## 🎯 Features

### Job seekers
- **Search & filter** — hero search, suggestion chips and category chips filter the featured grid live (`?q=` deep links work too)
- **Apply flow** — validated application dialog; submissions persist and lock the button to *Applied*
- **Bookmarks** — save/unsave jobs, remembered across visits
- **Job board** — *View all jobs* opens a searchable 14-role board
- **Career tools** (14 cards, all functional):
  - Skills & Strengths quiz + Personality profiler (scored, with progress, back/next, animated results, matched-role tags)
  - Career profile library + industry deep dives (searchable)
  - Interactive resume builder (live preview, `.txt` download, print/PDF)
  - ATS-optimized templates, cover-letter guide + generator (copy/download)
  - LinkedIn & interview-day checklists (progress saved locally)
  - Interview question bank, STAR guide, negotiation playbook
  - Offer comparison calculator, event RSVP list
- **Company reviews** — paginated review feed (`GET /reviews?page=&limit=`)
- **Newsletter** — validated, persists subscribers

### Employers
- **Recruiter dashboard** — post a job (validated), listings persist, render in *Your Postings* with delete, and drive the stat cards
- **Services booking** — all 9 CTAs open a validated booking flow ending in a reference number; *My bookings* view included
- **Applicants** section ready for the backend

### Platform
- **Auth** — seeker/recruiter login + register against `POST /register` / `POST /login`, JWT role decode, recruiter → dashboard redirect
- **Forgot password** — inline reset form with validation
- **Themes** — light/dark via `prefers-color-scheme` + manual toggle (`localStorage` theme)
- **Motion** — reveal-on-scroll, word-swap hero, magnetic buttons, tilt cards, rAF-throttled effects; fully disabled under `prefers-reduced-motion`
- **Accessibility** — semantic landmarks, focus-visible styles, ARIA roles on tabs/dialogs, keyboard-navigable modals, AA contrast

---

## 🏗 Architecture

```
┌─────────────┐   fetch    ┌──────────────┐
│ index.html  │ ─────────► │ header.html  │  ← shared nav, search, auth state
│ services    │            │ footer.html  │  ← newsletter, links
└─────┬───────┘            └──────────────┘
      │
      ▼
 js/modal.js  ── accessible in-page modal engine (focus trap, Esc, scroll lock)
      │
      ├── js/career-tools.js   quizzes · builders · guides · calculators
      ├── js/jobs.js           search · apply · bookmarks · job board
      ├── js/services-tools.js booking flow · my bookings
      ├── js/header.js         nav · header search · newsletter · auth button
      ├── js/motion.js         all animation (IntersectionObserver, rAF)
      ├── js/theme.js          showToast · theme toggle
      └── js/login.js          register/login/forgot-password contracts
```

**Design tokens** live in `css/tokens.css`; base/components/pages are layered, with `css/motion.css` last so animation overrides win, and `css/tools.css` for tool/modal UI.

**State** (all `localStorage`):

| Key | Purpose |
|-----|---------|
| `authToken` | JWT from login/register (contract) |
| `theme` | `light` / `dark` |
| `hh_saved_jobs` | bookmarked jobs |
| `hh_applications` | submitted applications |
| `hh_bookings` | service bookings |
| `hh_jobs` | recruiter postings |
| `hh_checklist_*`, `hh_events_registered`, `hh_subscribers` | misc tool state |

`sessionStorage: hh-preloaded` runs the preloader once per session.

---

## 📁 Project structure

```
HireHub/
├── index.html               home — hero search, featured jobs, stats
├── login.html               login / register / forgot password
├── career_advice.html       14 career tools + tabbed content
├── services.html            service packages + booking
├── company-review.html      company search + review feed
├── about.html               about page
├── recruiter-dashboard.html post job · postings · applicants · funnel
├── header.html / footer.html   fetched includes (not standalone)
├── css/
│   ├── tokens.css           design tokens (colors, spacing, type, z-index)
│   ├── base.css             reset, typography, utilities
│   ├── components.css       buttons, cards, forms, navbar, modal, tabs
│   ├── pages.css            page-specific sections
│   ├── motion.css           animation layer (loads last)
│   └── tools.css            tool/modal UI + print rules
├── js/
│   ├── theme.js             toast + theme (head of every page)
│   ├── modal.js             shared modal engine
│   ├── motion.js            all motion, reduced-motion aware
│   ├── header.js            nav, search, newsletter, auth button
│   ├── login.js             auth API contracts
│   ├── jobs.js              homepage search/apply/bookmarks
│   ├── career-tools.js      quizzes, builders, guides
│   └── services-tools.js    booking flow
├── assets/icons/            logo, app icon, 192/512 PNGs
├── assets/showcase/         animated SVGs used in this README
└── manifest.json            PWA manifest
```

---

## 🔌 Backend integration

The front end is wired for these endpoints (currently the backend is not running, so calls fail gracefully with *"Could not connect to the server."*):

| Method | Endpoint | Used by |
|--------|----------|---------|
| `POST` | `/register` | `js/login.js` |
| `POST` | `/login` | `js/login.js` → stores `authToken`, recruiter redirect |
| `GET`  | `/reviews?page=&limit=&company=` | `company-review.html` |

Ready to connect (currently `localStorage`):

- `POST /jobs` — recruiter dashboard postings
- `POST /applications` — homepage apply flow
- `POST /bookings` — services booking
- `POST /forgot-password` — login reset form

Swapping in the API means replacing the `load`/`save` helpers in `js/jobs.js`, `js/services-tools.js` and the dashboard script — markup and contracts don't change.

---

## 🧪 Verification

- All HTML parses clean (well-formed, no duplicate IDs, no dead `href="#"`)
- All JS parses (checked with JavaScriptCore); CSS braces balanced
- Every page + asset serves `200` over `python3 -m http.server`
- Contracts intact: login/header/review/tab IDs, JWT role handling, recruiter redirect
- Reduced motion: three layers (base CSS, motion.js gate, motion.css final states)

---

## ⚠️ Known leftovers

- `profile.html` doesn't exist yet — the header profile link is hidden
- Social sign-in buttons explain that OAuth isn't configured (email sign-in works)
- Seeker login has no post-login destination (no seeker dashboard yet)
- `logo.png` / old assets are unused; app icons are `HireHub-icon.svg` + `fav_icon-192/512.png`

---

## 📜 License

No license file has been chosen yet — all rights reserved by default.
