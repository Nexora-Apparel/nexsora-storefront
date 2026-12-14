(() => {
  const form = document.querySelector("#login-form");
  if (!form) return;

  const message = document.querySelector("#auth-error");
  const button = form.querySelector('button[type="submit"]');
  const email = form.querySelector('[name="email"]');
  const password = form.querySelector('[name="password"]');

  // Centralized, mobile-safe navigation for every Store Manager section.
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest("[data-view]");
    if (!link) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const view = link.dataset.view;
    if (typeof window.__NEXSORA_SHOW_VIEW === "function") {
      window.__NEXSORA_SHOW_VIEW(view);
    } else {
      document.querySelectorAll(".view").forEach(section => section.classList.toggle("active", section.id === "view-" + view));
      document.querySelectorAll("[data-view]").forEach(item => item.classList.toggle("active", item.dataset.view === view));
      const heading = document.querySelector("#page-title");
      if (heading) heading.textContent = link.textContent.trim();
    }
    if (window.history && window.location.hash !== "#" + view) window.history.replaceState({}, "", "#" + view);
  }, true);

  function showMessage(text) {
    if (!message) return;
    message.textContent = text;
    message.hidden = !text;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!form.reportValidity() || button.disabled) return;

    button.disabled = true;
    button.textContent = "Signing in…";
    showMessage("Checking your owner credentials…");

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.value.trim(), password: password.value })
      });

      let data = {};
      try { data = await response.json(); } catch {}

      if (!response.ok) {
        const messages = {
          400: "The login request was incomplete or invalid.",
          401: "The server rejected the email or password.",
          403: "The request origin was rejected. Open this Store Manager directly on its Preview address.",
          429: "Too many sign-in attempts. Wait 15 minutes before trying again.",
          503: "The sign-in service could not complete the database operation."
        };
        showMessage(messages[response.status] || "Sign-in failed (HTTP " + response.status + ").");
        return;
      }

      showMessage("Credentials accepted. Checking whether this browser retained the session…");
      const sessionResponse = await fetch("/api/admin/auth/session", {
        method: "GET",
        credentials: "include",
        cache: "no-store"
      });
      let session = {};
      try { session = await sessionResponse.json(); } catch {}

      if (!sessionResponse.ok || session.authenticated !== true) {
        const cookieState = session.cookiePresent === true ? "The session cookie reached the server but was not accepted." : "The session cookie was not sent back by this browser.";
        const serverReason = session.error ? " Server response: " + session.error + "." : "";
        showMessage("Login succeeded, but session verification failed (HTTP " + sessionResponse.status + "). " + cookieState + serverReason + " Keep this page open; no reload was triggered.");
        return;
      }

      window.__NEXSORA_AUTHENTICATED = true;
      if (typeof window.__NEXSORA_SHOW_ADMIN === "function") {
        window.__NEXSORA_SHOW_ADMIN(session.admin);
      } else {
        document.querySelector("#auth-screen").hidden = true;
        document.querySelector("#admin-shell").hidden = false;
        const overview = document.querySelector("#view-overview");
        if (overview) overview.classList.add("active");
      }
      form.reset();
      showMessage("");
    } catch (error) {
      showMessage("The login request failed before verification. " + (error && error.message ? error.message : "Check the connection and retry."));
    } finally {
      button.disabled = false;
      button.textContent = "Sign in";
    }
  }, true);
})();
