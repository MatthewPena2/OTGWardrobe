(() => {
  function showError(form, message) {
    const output = form.querySelector('[data-auth-error]');
    if (!output) return;
    output.textContent = message;
    output.hidden = false;
  }

  function clearError(form) {
    const output = form.querySelector('[data-auth-error]');
    if (!output) return;
    output.textContent = '';
    output.hidden = true;
  }

  function errorMessage(mode, response, data) {
    const detail = `${data?.message || ''} ${data?.code || ''}`.toLowerCase();
    if (mode === 'signin') {
      if (response.status >= 500) return 'We could not reach the sign-in service. Your entries are still here; please try again.';
      return 'We couldn’t sign you in with that email and password. Check both, or create an account if you’re new here.';
    }
    if (response.status === 409 || detail.includes('already exists') || detail.includes('use another email')) {
      return 'An account with that email already exists. Try signing in instead.';
    }
    if (detail.includes('password') && (detail.includes('short') || detail.includes('length'))) {
      return 'Choose a password with at least 10 characters.';
    }
    if (response.status >= 500) return 'We could not reach the account service. Your entries are still here; please try again.';
    return 'We couldn’t create your account. Check your details and try again.';
  }

  async function submitForm(event) {
    const form = event.target.closest('[data-auth-form]');
    if (!form) return;
    event.preventDefault();
    clearError(form);

    const submit = form.querySelector('[data-submit]');
    const mode = form.dataset.mode;
    const originalLabel = mode === 'signup' ? 'Create account' : 'Sign in';
    if (submit) {
      submit.disabled = true;
      submit.firstChild.textContent = mode === 'signup' ? 'Creating account… ' : 'Signing in… ';
    }

    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      if (typeof payload.email === 'string') payload.email = payload.email.trim();
      if (typeof payload.name === 'string') payload.name = payload.name.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80);
      const response = await fetch(form.action, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error || data.code) {
        showError(form, errorMessage(mode, response, data));
        return;
      }
      window.location.assign('/');
    } catch {
      showError(form, 'We couldn’t connect. Your email and password are still here; please try again.');
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.firstChild.textContent = originalLabel + ' ';
      }
    }
  }

  async function googleSignIn(event) {
    const button = event.target.closest('[data-google-signin]');
    if (!button) return;
    const form = button.closest('[data-auth-form]');
    clearError(form);
    button.disabled = true;
    button.textContent = 'Connecting to Google…';
    try {
      const response = await fetch('/api/auth/sign-in/social', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ provider: 'google', callbackURL: '/' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.url) throw new Error();
      window.location.assign(data.url);
    } catch {
      button.disabled = false;
      button.textContent = 'Continue with Google';
      showError(form, 'Google sign-in could not be started. Please try again.');
    }
  }

  function init() {
    document.addEventListener('submit', submitForm);
    document.addEventListener('click', googleSignIn);
    document.addEventListener('input', event => {
      const form = event.target.closest('[data-auth-form]');
      if (form) clearError(form);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
