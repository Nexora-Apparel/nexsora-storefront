(() => {
  const form = document.querySelector("#login-form");
  if (!form) return;

  const message = document.querySelector("#auth-error");
  const button = form.querySelector('button[type="submit"]');
  const email = form.querySelector('[name="email"]');
  const password = form.querySelector('[name="password"]');

  function showMessage(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  // Capture the submit before the larger Store Manager module. This keeps
  // login functional even if an unrelated admin module fails to initialize.
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();

    if (!form.reportValidity()) return;

    button.disabled = true;
    button.textContent = "Signing in…";
    showMessage("Checking your owner credentials…");

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.value,
          password: password.value
        })
      });

      let data = {};
      try { data = await response.json(); } catch {}

      if (!response.ok) {
        const messages = {
          400: "The login details were not accepted. Check the email and password format.",
          401: "Email or password is incorrect.",
          403: "The sign-in request was rejected. Open Store Manager directly from this Preview address.",
          429: "Too many sign-in attempts. Wait 15 minutes before trying again.",
          503: "The sign-in service cannot reach its database right now. Your password has not been changed."
        };
        showMessage(messages[response.status] || "Sign-in failed. Your details have been kept; retry after checking the connection.");
        return;
      }

      showMessage("Credentials accepted. Verifying the browser session…");
      const sessionResponse = await fetch("/api/admin/auth/session", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });
      let session = {};
      try { session = await sessionResponse.json(); } catch {}

      if (!sessionResponse.ok || session.authenticated !== true) {
        showMessage("The server accepted the credentials but this browser did not return the session cookie. Keep this page open; the session check has identified a cookie-handling issue.");
        return;
      }

      window.location.replace("/admin/");
    } catch {
      showMessage("The sign-in request could not reach the server. Check your connection and retry; your credentials have been kept.");
    } finally {
      button.disabled = false;
      button.textContent = "Sign in";
    }
  }, true);
})();