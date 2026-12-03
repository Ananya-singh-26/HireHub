/* ============================================================
   HireHub — Services booking flow
   ------------------------------------------------------------
   Every "Get Started / Book a Session / Post Job / Talk to
   Sales" button opens a real booking form through HHModal:
   details → validation → confirmation with a reference number.
   Bookings are stored in localStorage so "your bookings"
   survive a refresh. No backend required.
   ============================================================ */
(function () {
    'use strict';

    var LS_BOOKINGS = 'hh_bookings';

    function loadBookings() {
        try {
            return JSON.parse(localStorage.getItem(LS_BOOKINGS)) || [];
        } catch (e) { return []; }
    }
    function saveBookings(list) {
        try { localStorage.setItem(LS_BOOKINGS, JSON.stringify(list)); } catch (e) { /* private mode */ }
    }

    function makeRef() {
        var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        var out = '';
        for (var i = 0; i < 6; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
        return 'HH-' + out;
    }

    function todayPlus(days) {
        var d = new Date();
        d.setDate(d.getDate() + days);
        return d.toISOString().slice(0, 10);
    }

    function openBooking(service, price) {
        var modal = HHModal.open({
            title: 'Book: ' + service,
            wide: true,
            body:
                '<div class="booking-summary">' +
                '  <strong>' + service + '</strong>' +
                '  <p class="price">' + price + '</p>' +
                '</div>' +
                '<p class="tool-intro">Share your details and we\'ll confirm the slot. Saved on this device.</p>' +
                '<form id="book-form" novalidate>' +
                '  <div class="form-grid two-col">' +
                '    <div class="field"><label for="bk-name">Full name</label>' +
                '      <input id="bk-name" type="text" autocomplete="name" required>' +
                '      <span class="field-error">Please enter your name.</span></div>' +
                '    <div class="field"><label for="bk-email">Email</label>' +
                '      <input id="bk-email" type="email" autocomplete="email" placeholder="you@example.com" required>' +
                '      <span class="field-error">Enter a valid email address.</span></div>' +
                '    <div class="field"><label for="bk-date">Preferred date</label>' +
                '      <input id="bk-date" type="date" min="' + todayPlus(1) + '" value="' + todayPlus(3) + '" required>' +
                '      <span class="field-error">Pick a date from tomorrow onwards.</span></div>' +
                '    <div class="field"><label for="bk-slot">Preferred slot</label>' +
                '      <select id="bk-slot">' +
                '        <option value="Morning (9 AM – 12 PM)">Morning (9 AM – 12 PM)</option>' +
                '        <option value="Afternoon (12 PM – 4 PM)">Afternoon (12 PM – 4 PM)</option>' +
                '        <option value="Evening (4 PM – 8 PM)">Evening (4 PM – 8 PM)</option>' +
                '      </select></div>' +
                '  </div>' +
                '  <div class="field"><label for="bk-notes">Anything we should know? <span class="muted">(optional)</span></label>' +
                '    <textarea id="bk-notes" rows="3" placeholder="Target role, company, questions…"></textarea></div>' +
                '</form>' +
                '<div class="modal-actions">' +
                '  <button type="button" class="btn btn-secondary" id="bk-cancel">Cancel</button>' +
                '  <button type="button" class="btn btn-primary" id="bk-confirm">Confirm booking</button>' +
                '</div>'
        });

        var form = modal.body.querySelector('#book-form');

        function field(id) { return modal.body.querySelector(id); }
        function markInvalid(input, bad) {
            input.closest('.field').classList.toggle('has-error', bad);
            input.setAttribute('aria-invalid', bad ? 'true' : 'false');
        }

        function validate() {
            var name = field('#bk-name');
            var email = field('#bk-email');
            var date = field('#bk-date');

            var nameBad = !name.value.trim();
            var emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
            var dateBad = !date.value || date.value < todayPlus(1);

            markInvalid(name, nameBad);
            markInvalid(email, emailBad);
            markInvalid(date, dateBad);

            if (nameBad) name.focus();
            else if (emailBad) email.focus();
            else if (dateBad) date.focus();

            return !(nameBad || emailBad || dateBad);
        }

        // Clear error state as soon as the user fixes a field
        form.addEventListener('input', function (e) {
            var f = e.target.closest('.field');
            if (f && f.classList.contains('has-error')) {
                f.classList.remove('has-error');
                e.target.setAttribute('aria-invalid', 'false');
            }
        });

        modal.body.querySelector('#bk-cancel').addEventListener('click', function () {
            HHModal.close();
        });

        modal.body.querySelector('#bk-confirm').addEventListener('click', function () {
            if (!validate()) {
                if (window.showToast) window.showToast('Please fix the highlighted fields.', 'error');
                return;
            }

            var booking = {
                ref: makeRef(),
                service: service,
                price: price,
                name: field('#bk-name').value.trim(),
                email: field('#bk-email').value.trim(),
                date: field('#bk-date').value,
                slot: field('#bk-slot').value,
                notes: field('#bk-notes').value.trim(),
                createdAt: new Date().toISOString()
            };

            var all = loadBookings();
            all.unshift(booking);
            saveBookings(all);

            // Confirmation screen
            modal.body.innerHTML =
                '<div class="booking-done">' +
                '  <div class="result-icon" aria-hidden="true"><i class="fas fa-check"></i></div>' +
                '  <h3>Booking confirmed</h3>' +
                '  <p class="tool-intro">' + service + ' — ' + booking.date + ', ' + booking.slot + '</p>' +
                '  <div class="booking-ref">Reference: ' + booking.ref + '</div>' +
                '  <p class="tool-note"><i class="fas fa-envelope" aria-hidden="true"></i> ' +
                '  A confirmation would go to <strong>' + booking.email + '</strong> once the backend is connected.</p>' +
                '</div>' +
                '<div class="modal-actions">' +
                '  <button type="button" class="btn btn-secondary" id="bk-bookings">View my bookings</button>' +
                '  <button type="button" class="btn btn-primary" id="bk-done">Done</button>' +
                '</div>';

            if (window.showToast) window.showToast('Booking ' + booking.ref + ' confirmed.', 'success');

            modal.body.querySelector('#bk-done').addEventListener('click', function () {
                HHModal.close();
            });
            modal.body.querySelector('#bk-bookings').addEventListener('click', showBookings);
        });
    }

    function showBookings() {
        var bookings = loadBookings();

        var body;
        if (!bookings.length) {
            body = '<div class="empty-state">' +
                '<div class="empty-icon"><i class="fas fa-calendar-check" aria-hidden="true"></i></div>' +
                '<h3>No bookings yet</h3>' +
                '<p>Pick a service and book it — your reservations show up here.</p>' +
                '</div>';
        } else {
            body = '<div class="tool-list">' + bookings.map(function (b) {
                return '<div class="tool-row"><div class="row-body" style="display:flex;justify-content:space-between;gap:var(--space-3);flex-wrap:wrap;align-items:center;">' +
                    '<div><strong>' + b.service + '</strong>' +
                    '<span class="row-sub">' + b.date + ' · ' + b.slot + ' · ' + b.ref + '</span></div>' +
                    '<span class="tag">' + b.price + '</span></div></div>';
            }).join('') + '</div>';
        }

        var modal = HHModal.open({
            title: 'My Bookings',
            body: body +
                '<div class="modal-actions">' +
                (bookings.length ? '<button type="button" class="btn btn-secondary" id="mb-clear">Clear all</button>' : '') +
                '<button type="button" class="btn btn-primary" id="mb-close">Close</button>' +
                '</div>'
        });

        modal.body.querySelector('#mb-close').addEventListener('click', function () {
            HHModal.close();
        });
        var clearBtn = modal.body.querySelector('#mb-clear');
        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                saveBookings([]);
                showBookings();
                if (window.showToast) window.showToast('Bookings cleared.', 'success');
            });
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        // Service cards → booking modal
        document.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-book]');
            if (!btn) return;
            openBooking(btn.dataset.book, btn.dataset.price || '');
        });

        // "My bookings" affordance next to the hero CTA
        var link = document.querySelector('[data-show-bookings]');
        if (link) {
            link.addEventListener('click', function (e) {
                e.preventDefault();
                showBookings();
            });
        }
    });
})();
