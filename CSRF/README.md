# CSRF — Bank vs Attacker Demo

A teaching demo with two servers: a "bank" (victim) and an "attacker" (evil)
site, showing how Cross-Site Request Forgery works and how a CSRF token and
`SameSite=Strict` each independently stop it.

## Setup

```bash
cd CSRF
npm install
```

## Run (two terminals)

Terminal 1 — bank server (victim, port 4001):

```bash
npm run bank
```

Terminal 2 — attacker server (evil site, port 4002):

```bash
npm run attacker
```

Then open these **exact URLs** in your browser (Chrome/Edge/Brave — any
Chromium browser; Firefox and Safari also support this):

- **http://bank.localhost:4001** — the bank
- **http://evil.localhost:4002** — the attacker

### Why `bank.localhost` / `evil.localhost` and not just `localhost:4001` / `localhost:4002`

This is the single most important setup detail. Browsers decide "same-site"
vs "cross-site" using scheme + hostname only — **port numbers are ignored**.
`http://localhost:4001` and `http://localhost:4002` are therefore the *same
site* to the browser, and `SameSite` would never block anything between
them, silently breaking the whole demo.

`bank.localhost` and `evil.localhost` are different hostnames, so they're
genuinely cross-site — while both still resolve straight to `127.0.0.1`
automatically (per RFC 6761, built into the browser's own resolver). No
`/etc/hosts` edit, no extra setup.

## What to look at

Open the bank tab first (so it has a logged-in session), then the attacker
tab. The attacker tab fires its hidden-form attack automatically on load, so
flip back to the bank tab afterward — its balance polls every second and
will reflect the attack without a refresh.

| Mode | What changes | Result |
|---|---|---|
| 1 — No protection | nothing checked but session presence | every attack succeeds |
| 2 — CSRF token | `req.body._csrf` must match `req.session.csrfToken` | attacks fail (no token), real form still works |
| 3 — `SameSite=Strict` | the session cookie itself | attacks fail before the handler even runs — the cookie is never sent |

The three attacker tabs (hidden auto-submit form, `<img>` GET, `fetch` with
`no-cors`) all target the same `/transfer` endpoint with the three different
techniques real CSRF attacks use. Switch the bank's protection mode, reload
the attacker tab, and watch which ones still get through.

### A deliberate deviation from "textbook" SameSite=Lax

Modes 1 and 2 show the session cookie as `SameSite=None` (with `Secure`),
not `Lax`. This is intentional: an **explicit** `SameSite=Lax` cookie already
blocks cross-site POST forms, `<img>` GETs, and `fetch()` in every modern
browser, regardless of any CSRF-token check. If Mode 1 used Lax, none of the
three attacks below would work, and there'd be nothing to defend against in
the first place. `None` is what "no SameSite protection at all" actually
looks like — which is also a useful side lesson: modern browsers already
mitigate a lot of naive CSRF by default, well before a CSRF token ever gets
involved.

`SameSite=None` requires the `Secure` flag, which in turn requires
express-session to believe the connection is HTTPS. Since this demo runs on
plain HTTP, `bank-server.js` spoofs an `X-Forwarded-Proto: https` header to
itself (see the comment above `app.set('trust proxy', 1)`) purely so the
cookie can be demonstrated locally — a real deployment would have actual TLS
and wouldn't need this.

### Reset button

The "Reset balance" button on the bank page calls `POST /reset` via
`fetch()` and updates the DOM in place — no page reload.

## Project structure

```
CSRF/
  package.json
  bank-server.js        # port 4001 — victim site
  attacker-server.js    # port 4002 — evil site
  public/
    styles.css           # shared light-theme stylesheet (served by both servers)
  views/
    bank-page.html        # single template for the bank, re-rendered per mode
    attacker-page.html    # 3-tab attack demo
  tests/
    verify.js             # Playwright smoke test (all 3 modes x all 3 attacks)
```

## Testing

```bash
npm run bank
npm run attacker
npm test
```

`tests/verify.js` drives a real Chromium browser through all three
protection modes and all three attack vectors, checking the bank balance
after each, plus that legitimate same-origin transfers still work under
every mode.

## Notes

- `protectionMode` and the account balance live in plain server-side
  variables/session data — there's no database, this is a single-presenter
  demo, not a multi-user app.
- Switching protection mode calls `req.session.regenerate()`, which forces a
  brand new session cookie. That's the only moment a cookie's attributes can
  actually change — see the comment above the `cookie:` option in
  `bank-server.js`.
- The bank's `GET /transfer` route (used by the attacker's `<img>` tab) is
  deliberately bad practice, kept only to demonstrate why state-changing
  actions must never live behind GET.
