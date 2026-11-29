// MANDATORY: Feature detect 'popover' on HTMLElement.prototype.
if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js');
}

const copyTimers = new WeakMap();
let lastCopyMessage = '';

function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
        return document.execCommand('copy');
    } finally {
        field.remove();
        previousFocus?.focus({ preventScroll: true });
    }
}

function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    if (!tip) return;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastCopyMessage) message += '\u00A0';
    lastCopyMessage = message;
    tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => {
        tip.textContent = message;
    });
    copyTimers.set(
        button,
        setTimeout(() => {
            button.removeAttribute('data-copied');
            button.removeAttribute('data-failed');
            tip.textContent = '';
        }, 2000)
    );
}

async function copyFromTarget(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    if (!text) return;
    try {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            if (!legacyCopy(text)) throw new Error('Copy failed');
        }
        reportCopy(button, true);
    } catch {
        reportCopy(button, false);
    }
}

document.addEventListener(
    'command',
    (event) => {
        if (event.command && event.command.startsWith('--copy')) {
            copyFromTarget(event.source, event.target);
        }
    },
    true
);

if (typeof window !== 'undefined' && !('CommandEvent' in window)) {
    document.addEventListener('click', (event) => {
        if (event.defaultPrevented) return;
        const button = event.target.closest('button[command^="--copy"]');
        if (!button) return;
        const target = document.getElementById(button.getAttribute('commandfor'));
        if (target) copyFromTarget(button, target);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const sharePanel = document.getElementById('share-panel');
    if (sharePanel) {
        sharePanel.addEventListener('click', (e) => {
            const link = e.target.closest('a.share-item');
            if (link && typeof sharePanel.hidePopover === 'function') {
                sharePanel.hidePopover();
            }
        });
    }

    const form = document.getElementById('signup-form');
    const actionInputs = document.querySelectorAll('input[name="action"]');
    const recaptchaContainer = document.getElementById('recaptcha-container');
    const feedbackContainer = document.getElementById('feedback-container');
    const feedbackMessage = document.getElementById('feedback-message');
    const submitBtn = document.getElementById('submit-btn');

    // Initial UI Setup
    const initialAction = document.querySelector('input[name="action"]:checked');
    if (initialAction) {
        initialAction.dispatchEvent(new Event('change'));
    }

    // Fetch and display user count
    async function fetchUserCount() {
        try {
            const response = await fetch('/api/user-count');
            if (response.ok) {
                const data = await response.json();
                const displayElement = document.getElementById('user-count-display');
                if (displayElement && typeof data.count === 'number') {
                    displayElement.innerHTML = `${data.count.toLocaleString()} active subscribers &middot; <a href="/stats">see more stats</a>`;
                }
            }
        } catch (error) {
            console.error('Error fetching user count:', error);
        }
    }

    fetchUserCount();

    if (!form) return;

    // Toggle UI based on action (Signup vs Remove)
    actionInputs.forEach(input => {
        input.addEventListener('change', (e) => {
            if (e.target.value === 'signup') {
                recaptchaContainer.style.display = 'block';
                feedbackContainer.style.display = 'none';
                submitBtn.textContent = 'Subscribe';
            } else {
                recaptchaContainer.style.display = 'none';
                feedbackContainer.style.display = 'block';
                submitBtn.textContent = 'Unsubscribe';
            }
        });
    });

    // Check URL parameters for action and email
    const urlParams = new URLSearchParams(window.location.search);
    const actionParam = urlParams.get('action');
    const emailParam = urlParams.get('email');

    if (emailParam) {
        document.getElementById('email').value = emailParam;
    }

    if (actionParam === 'unsubscribe') {
        const unsubscribeRadio = document.getElementById('action-remove');
        if (unsubscribeRadio) {
            unsubscribeRadio.checked = true;
            // Trigger change event to update UI
            unsubscribeRadio.dispatchEvent(new Event('change'));
        }
    }

    // Handle Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Reset feedback
        feedbackMessage.style.display = 'none';
        feedbackMessage.className = '';
        submitBtn.disabled = true;

        const formData = new FormData(form);
        const action = formData.get('action');
        const email = formData.get('email');
        const notes = formData.get('notes');

        try {
            let response;

            if (action === 'signup') {
                // Get Recaptcha Token
                const recaptchaToken = grecaptcha.getResponse();
                if (!recaptchaToken) {
                    showFeedback('Please complete the captcha.', 'error');
                    submitBtn.disabled = false;
                    return;
                }

                // Prepare Signup Payload
                const payload = {
                    email,
                    notes,
                    recaptchaToken
                };

                response = await fetch('/signup', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

            } else {
                // Prepare Unsubscribe Payload (POST request)
                response = await fetch('/unsubscribe', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email, notes })
                });
            }

            const resultText = await response.text();

            if (response.ok) {
                showFeedback(resultText, 'success');
                if (action === 'signup') {
                    form.reset();
                    grecaptcha.reset();
                }
            } else {
                showFeedback(resultText || 'An error occurred. Please try again.', 'error');
            }

        } catch (error) {
            console.error('Error:', error);
            showFeedback('Network error. Please try again later.', 'error');
        } finally {
            submitBtn.disabled = false;
        }
    });

    function showFeedback(message, type) {
        feedbackMessage.textContent = message;
        feedbackMessage.className = type === 'success' ? 'feedback-success' : 'feedback-error';
        feedbackMessage.style.display = 'block';
    }
});

// Placeholder for Recaptcha callback if needed
window.onRecaptchaLoad = function () {
    console.log('Recaptcha loaded');
};
