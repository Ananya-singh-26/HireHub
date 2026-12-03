/* ============================================================
   HireHub — login / register page behaviour
   ------------------------------------------------------------
   Contracts preserved:
   - POST http://localhost:3001/register  { name, email, password, role }
   - POST http://localhost:3001/login     { email, password }
   - localStorage 'authToken' stores the JWT
   - recruiters → recruiter-dashboard.html (role decoded from
     the JWT payload — the login API returns only the token)
   - IDs: seeker-btn recruiter-btn login-form-container
          register-form-container login-form register-form
          name-label register-name register-email
          register-password register-confirm-password
          login-email login-password toggle-link toggle-text
          message-box (.message-box .success / .error)
   ============================================================ */
(function () {
    'use strict';

    /* --- DOM elements --- */
    var seekerBtn = document.getElementById('seeker-btn');
    var recruiterBtn = document.getElementById('recruiter-btn');

    var loginFormContainer = document.getElementById('login-form-container');
    var registerFormContainer = document.getElementById('register-form-container');
    var loginForm = document.getElementById('login-form');
    var registerForm = document.getElementById('register-form');

    var nameLabel = document.getElementById('name-label');
    var nameInput = document.getElementById('register-name');

    var toggleLink = document.getElementById('toggle-link');
    var toggleText = document.getElementById('toggle-text');

    var messageBox = document.getElementById('message-box');

    /* --- Backend API URL (unchanged) --- */
    var API_URL = 'http://localhost:3001';

    /* --- State --- */
    var currentRole = 'seeker';   // 'seeker' | 'recruiter'
    var isLoginView = true;       // true = login, false = register

    /* --- Motion preferences (animation hooks are additive only) --- */
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var flipWrap = document.querySelector('.forms-flip');
    var authCard = document.querySelector('.auth-card');

    /* ================= Helpers ================= */

    function showMessage(text, type) {
        messageBox.textContent = text;
        messageBox.className = 'message-box ' + type;
        if (type === 'error') shakeCard();
    }

    /* Horizontal error shake on the auth card */
    function shakeCard() {
        if (reduceMotion || !authCard) return;
        authCard.classList.remove('shake');
        void authCard.offsetWidth; // restart the animation
        authCard.classList.add('shake');
        setTimeout(function () { authCard.classList.remove('shake'); }, 500);
    }

    /* SVG check overlay + confetti after a successful registration */
    function celebrate() {
        var burst = document.getElementById('success-burst');
        if (burst) {
            burst.hidden = false; // re-showing restarts the stroke draw
            setTimeout(function () { burst.hidden = true; }, 1350);
        }
        if (!reduceMotion && typeof window.confetti === 'function') {
            window.confetti({
                particleCount: 110,
                spread: 75,
                startVelocity: 32,
                origin: { y: 0.6 },
                colors: ['#4f46e5', '#22d3ee', '#ff8a3d', '#a5b4fc'],
                disableForReducedMotion: true
            });
        }
    }

    function hideMessage() {
        messageBox.textContent = '';
        messageBox.className = 'message-box';
    }

    /* Inline field validation — adds .has-error to the wrapping .field */
    function setFieldError(input, hasError, message) {
        var field = input.closest('.field');
        if (!field) return;
        field.classList.toggle('has-error', hasError);
        if (message) {
            var err = field.querySelector('.field-error');
            if (err) err.textContent = message;
        }
    }

    function isEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    }

    function clearErrors(form) {
        form.querySelectorAll('.field.has-error').forEach(function (f) {
            f.classList.remove('has-error');
        });
    }

    function updateNameField() {
        if (currentRole === 'seeker') {
            nameLabel.textContent = 'Full Name';
            nameInput.placeholder = 'Jane Doe';
        } else {
            nameLabel.textContent = 'Company Name';
            nameInput.placeholder = 'Innovate Inc.';
        }
    }

    function switchRole(activeButton, inactiveButton) {
        activeButton.classList.add('active');
        activeButton.setAttribute('aria-pressed', 'true');
        inactiveButton.classList.remove('active');
        inactiveButton.setAttribute('aria-pressed', 'false');
    }

    function toggleForms() {
        /* 3D flip: rotate to edge-on, swap the forms at the midpoint,
           then rotate back from the other side. Without motion
           preference support the swap happens instantly. */
        if (flipWrap && !reduceMotion) {
            flipWrap.classList.add('flip-mid');
            setTimeout(function () {
                applyFormSwap();
                flipWrap.classList.add('flip-start');   // jump to -90deg, no transition
                flipWrap.classList.remove('flip-mid');
                requestAnimationFrame(function () {
                    requestAnimationFrame(function () {
                        flipWrap.classList.remove('flip-start'); // rotate back to 0
                    });
                });
            }, 230);
        } else {
            applyFormSwap();
        }
    }

    function applyFormSwap() {
        isLoginView = !isLoginView;
        loginFormContainer.classList.toggle('active', isLoginView);
        registerFormContainer.classList.toggle('active', !isLoginView);
        hideMessage();
        clearErrors(loginForm);
        clearErrors(registerForm);

        if (isLoginView) {
            toggleText.innerHTML = 'Don\'t have an account? <a href="#" id="toggle-link">Sign up</a>';
        } else {
            toggleText.innerHTML = 'Already have an account? <a href="#" id="toggle-link">Sign in</a>';
        }
        // The link above is recreated, so re-bind it
        document.getElementById('toggle-link').addEventListener('click', handleToggleClick);
    }

    function handleToggleClick(e) {
        e.preventDefault();
        toggleForms();
    }

    /* Decode JWT payload (role-based redirect) */
    function decodeTokenRole(token) {
        try {
            var base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            return JSON.parse(atob(base64)).role || null;
        } catch (e) {
            console.error('Failed to decode token:', e);
            return null;
        }
    }

    /* ================= Event listeners ================= */

    seekerBtn.addEventListener('click', function () {
        if (currentRole !== 'seeker') {
            currentRole = 'seeker';
            switchRole(seekerBtn, recruiterBtn);
            updateNameField();
        }
    });

    recruiterBtn.addEventListener('click', function () {
        if (currentRole !== 'recruiter') {
            currentRole = 'recruiter';
            switchRole(recruiterBtn, seekerBtn);
            updateNameField();
        }
    });

    toggleLink.addEventListener('click', handleToggleClick);

    /* Password show / hide toggles */
    document.querySelectorAll('.password-toggle').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var input = document.getElementById(btn.dataset.target);
            if (!input) return;
            var showing = input.type === 'text';
            input.type = showing ? 'password' : 'text';
            btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
            var icon = btn.querySelector('i');
            if (icon) icon.className = showing ? 'far fa-eye' : 'far fa-eye-slash';
        });
    });

    /* Social buttons — respond honestly until OAuth is configured */
    document.querySelectorAll('.social-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            var provider = btn.dataset.provider || 'This provider';
            var text = provider + ' sign-in needs OAuth on the backend — use email sign-in for now.';
            window.showToast
                ? window.showToast(text, 'error')
                : showMessage(text, 'error');
        });
    });

    /* Forgot password — reveal the inline reset form, validate, confirm */
    (function forgotPassword() {
        var link = document.getElementById('forgot-link');
        var form = document.getElementById('forgot-form');
        if (!link || !form) return;

        link.addEventListener('click', function (e) {
            e.preventDefault();
            form.hidden = !form.hidden;
            if (!form.hidden) {
                form.querySelector('#forgot-email').focus();
                link.textContent = 'Hide reset form';
            } else {
                link.textContent = 'Forgot your password?';
            }
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var input = form.querySelector('#forgot-email');
            var field = input.closest('.field');
            var valid = isEmail(input.value.trim());

            field.classList.toggle('has-error', !valid);
            input.setAttribute('aria-invalid', valid ? 'false' : 'true');
            if (!valid) {
                input.focus();
                return;
            }

            // No password-reset endpoint yet — confirm the flow end-to-end
            showMessage(
                'If an account exists for ' + input.value.trim() +
                ', a reset link would be sent once POST /forgot-password is connected.',
                'success'
            );
            form.hidden = true;
            link.textContent = 'Forgot your password?';
            input.value = '';
        });
    })();

    /* ================= Registration ================= */

    registerForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideMessage();
        clearErrors(registerForm);

        var name = document.getElementById('register-name').value.trim();
        var email = document.getElementById('register-email').value.trim();
        var password = document.getElementById('register-password').value;
        var confirmPassword = document.getElementById('register-confirm-password').value;

        /* Inline validation */
        var valid = true;
        if (!name) { setFieldError(nameInput, true); valid = false; }
        if (!isEmail(email)) {
            setFieldError(document.getElementById('register-email'), true);
            valid = false;
        }
        if (password.length < 8) {
            setFieldError(document.getElementById('register-password'), true);
            valid = false;
        }
        if (password !== confirmPassword) {
            setFieldError(document.getElementById('register-confirm-password'), true,
                'Passwords do not match.');
            valid = false;
        } else {
            setFieldError(document.getElementById('register-confirm-password'), false);
        }
        if (!valid) { shakeCard(); return; }

        try {
            var response = await fetch(API_URL + '/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name, email: email, password: password, role: currentRole })
            });

            var data = await response.json();

            if (response.ok) {
                showMessage(data.message, 'success');
                registerForm.reset();
                celebrate();
                setTimeout(function () { toggleForms(); }, 1500);
            } else {
                showMessage(data.message || 'Registration failed.', 'error');
            }
        } catch (error) {
            showMessage('Could not connect to the server.', 'error');
        }
    });

    /* ================= Login ================= */

    loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideMessage();
        clearErrors(loginForm);

        var email = document.getElementById('login-email').value.trim();
        var password = document.getElementById('login-password').value;

        /* Inline validation */
        var valid = true;
        if (!isEmail(email)) {
            setFieldError(document.getElementById('login-email'), true);
            valid = false;
        }
        if (!password) {
            setFieldError(document.getElementById('login-password'), true);
            valid = false;
        }
        if (!valid) { shakeCard(); return; }

        try {
            var response = await fetch(API_URL + '/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, password: password })
            });

            var data = await response.json();

            if (response.ok) {
                showMessage(data.message || 'Login successful!', 'success');
                localStorage.setItem('authToken', data.token);

                /* Role-based redirect — decoded from the JWT since the
                   login API response doesn't include the role field. */
                var role = data.role || decodeTokenRole(data.token);
                if (role === 'recruiter') {
                    setTimeout(function () {
                        window.location.href = 'recruiter-dashboard.html';
                    }, 1000);
                } else {
                    // Seeker dashboard not built yet — stay on the page
                    console.log('Logged in as a seeker. Dashboard not yet created.');
                }
            } else {
                showMessage(data.message || 'Invalid credentials.', 'error');
            }
        } catch (error) {
            showMessage('Could not connect to the server.', 'error');
        }
    });

    /* ================= Initial setup ================= */
    updateNameField();
})();
