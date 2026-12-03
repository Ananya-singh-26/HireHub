/* ============================================================
   HireHub — shared in-page modal engine
   ------------------------------------------------------------
   Powers every interactive tool (quizzes, builders, guides,
   booking flows). One backdrop element, created lazily.

   API:
     var m = HHModal.open({
       title: 'Skills Quiz',     // required
       body:  htmlStringOrNode,  // required
       wide:  true,              // optional: wider dialog
       onClose: function () {}   // optional
     });
     m.body;     // content root — re-render tool UI here
     m.close();  // close programmatically

   Accessibility: role=dialog, aria-modal, labelled by title,
   focus moved in on open, Tab trapped, Esc closes, focus
   restored to the trigger on close, body scroll locked.
   ============================================================ */
(function () {
    'use strict';

    var backdrop = null;
    var modalEl = null;
    var bodyEl = null;
    var titleEl = null;
    var lastFocused = null;
    var onCloseCb = null;
    var openState = false;

    function build() {
        backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML =
            '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="hh-modal-title">' +
            '  <div class="modal-header">' +
            '    <h2 id="hh-modal-title"></h2>' +
            '    <button type="button" class="modal-close" aria-label="Close dialog">' +
            '      <i class="fas fa-xmark" aria-hidden="true"></i>' +
            '    </button>' +
            '  </div>' +
            '  <div class="modal-body"></div>' +
            '</div>';
        document.body.appendChild(backdrop);

        modalEl = backdrop.querySelector('.modal');
        titleEl = backdrop.querySelector('#hh-modal-title');
        bodyEl = backdrop.querySelector('.modal-body');

        backdrop.querySelector('.modal-close').addEventListener('click', close);
        backdrop.addEventListener('mousedown', function (e) {
            if (e.target === backdrop) close();
        });
        document.addEventListener('keydown', onKeydown, true);
    }

    function focusables() {
        return Array.prototype.slice.call(
            modalEl.querySelectorAll(
                'a[href], button:not([disabled]), input:not([disabled]), ' +
                'select:not([disabled]), textarea:not([disabled]), ' +
                '[tabindex]:not([tabindex="-1"])'
            )
        ).filter(function (el) {
            return el.offsetParent !== null || el === document.activeElement;
        });
    }

    function onKeydown(e) {
        if (!openState) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            close();
            return;
        }

        if (e.key === 'Tab') {
            var items = focusables();
            if (!items.length) return;
            var first = items[0];
            var last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    }

    function close() {
        if (!openState) return;
        openState = false;
        backdrop.classList.remove('open');
        backdrop.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';

        var cb = onCloseCb;
        onCloseCb = null;
        bodyEl.innerHTML = '';

        if (lastFocused && typeof lastFocused.focus === 'function') {
            lastFocused.focus();
        }
        lastFocused = null;
        if (cb) cb();
    }

    function open(opts) {
        if (!backdrop) build();
        if (openState) close();

        lastFocused = document.activeElement;
        onCloseCb = typeof opts.onClose === 'function' ? opts.onClose : null;

        titleEl.textContent = opts.title || '';
        bodyEl.innerHTML = '';
        if (opts.body instanceof Node) {
            bodyEl.appendChild(opts.body);
        } else {
            bodyEl.innerHTML = opts.body || '';
        }

        modalEl.classList.toggle('modal-wide', !!opts.wide);
        backdrop.classList.add('open');
        backdrop.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        openState = true;

        // Move focus into the dialog (first focusable, else the dialog itself)
        var items = focusables();
        (items[0] || modalEl).focus();

        return { body: bodyEl, close: close, el: modalEl };
    }

    window.HHModal = {
        open: open,
        close: close,
        isOpen: function () { return openState; }
    };
})();
