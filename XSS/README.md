# Cross-Site Scripting (XSS)

One page, one toggle (VULNERABLE / SAFE), three attack vectors, six mitigations. A tiny Express
backend only exists to set real CSP headers for Mitigation 6 — everything else is plain HTML/CSS/JS.

## 1. The vulnerability

When user-controlled input is written into the DOM with `innerHTML` instead of `textContent`,
any HTML the attacker includes — `<script>` tags, `<img onerror>`, etc. — gets parsed and run by
the browser as part of the page, with full access to cookies, the DOM, and the user's session.

## 2. The attack

With the toggle on **VULNERABLE MODE** (red, default on load):

- **Scenario 1 — direct injection**: the input is pre-filled with `<script>alert('XSS')</script>`.
  Click **Inject** → alert fires. Click **Session Hijack** / **DOM Read** / **Keylogger** /
  **Fake Login Form** to run four different real payloads — open DevTools and watch the
  **Console** for what each one steals and the **Network** tab for where it tries to send it
  (`attacker.com`, which always fails — that's the point, the attempt still happened).
- **Scenario 2 — `onerror` injection**: no `<script>` tag at all — a broken image's `onerror`
  handler fires just the same. Click **Cookie-Stealing onerror** for the dangerous version.
- **Scenario 3 — reflected XSS via URL**: click either crafted `?search=` link. The payload
  comes from the address bar, not a form, and still executes — classic reflected XSS.

Flip the toggle to **SAFE MODE** (green) and repeat any of the above — same buttons, same
payloads, nothing executes. The console logs a "Blocked" line explaining why, and the Network
tab stays empty.

## 3. The fix

One line, applied identically across all three scenarios:

```js
element.innerHTML = userInput;    // vulnerable
element.textContent = userInput;  // safe — this is the toggle
```

`textContent` never parses its input as HTML, so injected tags/attributes just render as
literal, harmless text. The Mitigations section below the scenarios covers five more layers
worth knowing: manual escaping, never using `eval()`, how React handles this by default,
DOMPurify (actually wired up and running against a live payload), and — the one with its own
backend endpoint — Content Security Policy headers. Toggle CSP between **weak** (`unsafe-inline` —
defeats the purpose), **strong** (per-load nonce — blocks anything without it), and
**report-only** (logs violations to the server terminal without blocking anything) and watch
the header value on the page update after the reload.

## 4. Run instructions

```bash
cd XSS
npm install
node server.js          # or: npm run dev   (nodemon, auto-restarts on server.js edits)
```

Open **http://localhost:4000**. Use `PORT=3001 node server.js` if port 4000 is already taken by
something else on your machine.

The terminal prints CSP violation reports live whenever **Report-Only** mode is active.
