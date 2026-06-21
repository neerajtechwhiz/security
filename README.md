# Web Security Playground

Hands-on, runnable demos of real web vulnerabilities — and the exact fix for each one.

No slides, no theory-only write-ups. Every topic here is a small Express app you run on
your own machine, where you flip a switch between **VULNERABLE** and **SAFE** and watch the
*same* attack succeed and then fail, with DevTools open the whole time. The goal is for
anyone — student, junior dev, bootcamp grad, interview prep, or just curious — to walk away
having actually *seen* the bug happen, not just read about it.

> ⚠️ **For local learning only.** Every app in this repo is intentionally vulnerable.
> Run them on `localhost` only. Never deploy any of this to a public server, and never
> point these techniques at a system you don't own or don't have explicit written
> permission to test. See [Responsible use](#responsible-use) below.

---

## Table of contents

- [Why this repo exists](#why-this-repo-exists)
- [How every demo is built](#how-every-demo-is-built)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [What's covered so far](#whats-covered-so-far)
  - [1. Cross-Site Scripting (XSS)](#1-cross-site-scripting-xss)
  - [2. Cross-Site Request Forgery (CSRF)](#2-cross-site-request-forgery-csrf)
  - [3. Clickjacking & IFrame Sandboxing](#3-clickjacking--iframe-sandboxing)
  - [4. Server-Side Request Forgery (SSRF)](#4-server-side-request-forgery-ssrf)
  - [5. DDoS & Rate Limiting](#5-ddos--rate-limiting)
- [Suggested learning path](#suggested-learning-path)
- [Putting it all together: what a secure app looks like](#putting-it-all-together-what-a-secure-app-looks-like)
- [Repo structure](#repo-structure)
- [Shared design system](#shared-design-system)
- [Troubleshooting](#troubleshooting)
- [Roadmap — ideas for future modules](#roadmap--ideas-for-future-modules)
- [Contributing](#contributing)
- [Responsible use](#responsible-use)
- [License](#license)

---

## Why this repo exists

Most security write-ups explain a vulnerability in the abstract. This repo takes the
opposite approach: **build the smallest possible app that's actually vulnerable, then
break it yourself.** Reading "CSRF happens when a browser auto-sends cookies on
cross-site requests" is fine — watching a hidden form on an `evil.localhost` tab drain a
bank balance on a `bank.localhost` tab you're logged into, in real time, is what makes it
stick.

Every module is self-contained, has no external dependencies beyond `npm install`, and
is designed to be run, broken, fixed, and re-run in under ten minutes.

## How every demo is built

All modules follow the same teaching pattern, so once you understand one, the rest feel
familiar:

- **A VULNERABLE / SAFE toggle, not two separate apps.** Flipping the toggle swaps the
  exact code path live — same UI, same buttons, same payloads — so you can compare cause
  and effect without re-reading code.
- **Real payloads, real headers, real network calls.** Nothing is mocked or simulated with
  a comment saying "imagine this steals your cookie." The session-hijack payload really
  reads `document.cookie`; the SSRF demo really reaches an internal-only route; the rate
  limiter really returns real `429` responses.
- **Two-server attacks use two real servers.** Where the attack genuinely requires a
  victim site and an attacker site (CSRF, Clickjacking), the demo runs two small Express
  servers side by side — a "bank" and an "attacker" — instead of faking cross-origin
  behavior inside one app.
- **Every module's README follows the same four sections**: *the vulnerability* (why it
  happens), *the attack* (exact steps + what to watch in DevTools), *the fix* (the literal
  code diff that closes the hole), and *run instructions*.
- **DevTools is part of the demo.** Open the Console and Network tabs before you start —
  several payloads only make sense once you see what they log or where they try to send
  data.
- **Some modules ship automated tests** (Playwright) so you can verify a fix still works
  after you change anything, via `npm test`.

## Prerequisites

- **Node.js 18+** (developed and tested on Node 22) and **npm**
- A modern Chromium-based browser (Chrome, Edge, or Brave) for the best results — Firefox
  and Safari work for most demos too, but a couple of clickjacking/cookie details are
  called out as Chromium-specific in the relevant README
- Nothing else — no database, no Docker, no cloud account, no API keys

## Quick start

```bash
git clone <this-repo-url>
cd security

# every module is an independent npm project — pick one and go
cd XSS
npm install
npm start
```

Then open the URL printed in your terminal. Each module below has its own exact run
command (some need two terminals).

## What's covered so far

| # | Topic | Folder | Status |
|---|---|---|---|
| 1 | Cross-Site Scripting (XSS) | [`XSS/`](./XSS) | ✅ Done |
| 2 | Cross-Site Request Forgery (CSRF) | [`CSRF/`](./CSRF) | ✅ Done |
| 3 | Clickjacking & IFrame Sandboxing | [`IFrame Protection/`](./IFrame%20Protection) | ✅ Done |
| 4 | Server-Side Request Forgery (SSRF) | [`SSRF/`](./SSRF) | ✅ Done |
| 5 | DDoS & Rate Limiting | [`DDoS-Rate-Limiting/`](./DDoS-Rate-Limiting) | ✅ Done |

Each one is detailed below — what you'll learn, how to run it, and what to actually click
on. Full depth lives in each module's own `README.md`; this is the map.

### 1. Cross-Site Scripting (XSS)

**Folder:** [`XSS/`](./XSS) · **Full write-up:** [`XSS/README.md`](./XSS/README.md)

**What you'll learn:** how injecting user input into the DOM via `innerHTML` lets an
attacker run arbitrary JavaScript in another user's browser session — and six layers of
defense against it, from a one-line `textContent` swap up to a real, working
**Content-Security-Policy (CSP)** header, arguably the single most important HTTP
security header on the modern web.

**What's inside:** one page, a VULNERABLE/SAFE toggle, and three attack vectors:

1. **Direct injection** — a `<script>` payload plus four real-world payloads (session
   hijack, DOM read, keylogger, fake login form) you trigger with one click each.
2. **`onerror` injection** — no `<script>` tag needed; a broken `<img>` tag's `onerror`
   handler runs the payload just the same.
3. **Reflected XSS via URL** — the payload comes from `?search=` in the address bar
   instead of a form.

**The primary fix — one line, and it's what the toggle actually swaps:**

```js
element.innerHTML = userInput;    // vulnerable — parses the input as HTML
element.textContent = userInput;  // safe — always treats it as plain text
```

**Five more mitigations live in the Mitigations panel below the scenarios:** manual
HTML-escaping, why `eval()` should never touch user input (`JSON.parse()` instead), how
React's JSX escapes by default — and how `dangerouslySetInnerHTML` reopens the exact same
hole — and DOMPurify sanitizing a real payload live in the browser via a CDN-loaded copy
of the actual library.

**Why CSP gets its own callout:** every mitigation above relies on the *application*
remembering to escape or sanitize correctly, every single time. A Content-Security-Policy
header is enforced by the *browser* instead — it tells the browser, at the protocol
level, exactly which script sources are allowed to execute at all, so even a payload that
slips past every other defense still doesn't run. The Express backend sets a real CSP
header on every response, and you can flip it live between three modes and watch the
effect immediately:

| Mode | Header sent | What it does |
|---|---|---|
| **Weak** | `script-src 'self' 'unsafe-inline' ...` | `unsafe-inline` lets injected inline scripts run too — this defeats CSP entirely, and is shown so you can recognize it in a real app's headers. |
| **Strong** | `script-src 'self' 'nonce-<random>' ...` | Only `<script>` tags carrying that exact, freshly-generated-per-load nonce are allowed to run — an attacker's injected `<script>` has no way to know the nonce in advance. |
| **Report-Only** | `Content-Security-Policy-Report-Only: ...; report-uri /csp-report` | Nothing is blocked — every violation is only logged. This is how real teams safely test a new policy against production traffic before switching it to enforced. |

Switching modes reloads the page and shows the live header value on screen; in
**Report-Only** mode, violation reports stream into your terminal in real time so you can
see exactly what the policy would have stopped.

**Run it:**

```bash
cd XSS
npm install
node server.js          # or: npm run dev (nodemon, auto-restarts on edits)
```

Open **http://localhost:4000** (override with `PORT=3001 node server.js` if needed).

---

### 2. Cross-Site Request Forgery (CSRF)

**Folder:** [`CSRF/`](./CSRF) · **Full write-up:** [`CSRF/README.md`](./CSRF/README.md)

**What you'll learn:** how a logged-in user can be tricked into firing a state-changing
request from a completely different site — and how a CSRF token and `SameSite=Strict`
each *independently* stop it, with browsers already blocking more of this than most
people assume.

**What's inside:** two real servers — a bank (victim, logged-in session) and an attacker
(evil site) — and three protection modes you switch live:

| Mode | What changes | Result |
|---|---|---|
| 1 — No protection | nothing checked but session presence | every attack succeeds |
| 2 — CSRF token | request body token must match the session's token | attacks fail, real form still works |
| 3 — `SameSite=Strict` | the session cookie itself | attacks fail before the handler even runs |

The attacker page fires the same `/transfer` request three different ways real attacks
use it — a hidden auto-submitting form, an `<img>` GET, and a `fetch()` with `no-cors` —
so you see all three blocked (or not) at once.

**Run it (two terminals):**

```bash
cd CSRF
npm install
npm run bank        # terminal 1 — http://bank.localhost:4001
npm run attacker     # terminal 2 — http://evil.localhost:4002
```

Open the bank tab first (so it has a session), then the attacker tab. Why
`bank.localhost` / `evil.localhost` instead of two ports on plain `localhost` — browsers
ignore port numbers when deciding "same-site," so two different ports on `localhost`
would never trigger the cookie behavior this demo is built to show. Both hostnames
resolve straight to `127.0.0.1` automatically; no `/etc/hosts` edits needed.

Optional automated check: `npm test` (Playwright, drives all 3 modes × all 3 attacks).

---

### 3. Clickjacking & IFrame Sandboxing

**Folder:** [`IFrame Protection/`](./IFrame%20Protection) · **Full write-up:**
[`IFrame Protection/README.md`](./IFrame%20Protection/README.md)

**What you'll learn:** how an attacker can stack an invisible iframe of a real site over
a fake button so your click lands on the real page instead — how `X-Frame-Options` and
CSP's `frame-ancestors` stop a page from being framed at all — and, with a live
production example, what those exact headers look like on a real site you already use.
Plus a second, separate case: the iframe `sandbox` attribute, and exactly how much
protection each combination of its tokens actually buys you.

**What's inside:** a bank (victim) and attacker site, four tabs:

| Tab | Target | Header sent | Result |
|---|---|---|---|
| 1. No protection | our own bank server | none | iframe loads, the click is hijacked |
| 2. `X-Frame-Options: DENY` | our own bank server | blocks framing | browser refuses to render the frame |
| 3. CSP `frame-ancestors 'none'` | our own bank server | blocks framing | browser refuses to render the frame |
| 4. Real-world proof | **youtube.com**, live | `X-Frame-Options: SAMEORIGIN` on the homepage; skipped on `/embed/...` | homepage refuses to be framed; the embed endpoint allows it, by design |

Tab 4 isn't a toy reproduction — it loads the real `youtube.com` homepage (blocked) next
to a real `youtube.com/embed/...` URL (allowed), side by side, so you can open DevTools →
Network and see Google's actual, live response headers doing exactly what tabs 1–3 just
taught you, on infrastructure you didn't build yourself.

A "show iframe overlay" toggle on tabs 1–3 makes the invisible frame visible
(semi-transparent, red outline) so you can see exactly what's stacked on top of the decoy
button.

A separate **sandbox demo** embeds the same untrusted content four times, changing only
the `sandbox` attribute, to show that `sandbox="allow-scripts allow-same-origin"` quietly
cancels out the opaque-origin protection that `allow-scripts` alone relies on — a subtle,
commonly-misunderstood gotcha (Chrome even warns about it in the console).

**Run it (two terminals):**

```bash
cd "IFrame Protection"
npm install
npm run bank        # terminal 1 — http://localhost:3001
npm run attacker     # terminal 2 — http://localhost:3002
```

Open **http://localhost:3002**. Sandbox demo: **http://localhost:3001/sandbox-demo**.
Tab 4 needs an active internet connection, since it loads the real `youtube.com`; tabs
1–3 and the sandbox demo work fully offline.

Optional automated check: `npm test` (Playwright — responsiveness + interactivity).

---

### 4. Server-Side Request Forgery (SSRF)

**Folder:** [`SSRF/`](./SSRF) · **Full write-up:** [`SSRF/README.md`](./SSRF/README.md)

**What you'll learn:** how a server-side "fetch this URL for me" feature (link previews,
webhooks, image proxies — anything that fetches a user-supplied URL) can be abused to make
the *server* reach internal-only resources the attacker could never reach directly —
internal admin panels, local files, and — most famously — cloud metadata endpoints that
hand out live credentials.

**What's inside:** one server, a link-preview feature under attack, and a fake internal
service (`/internal/passwords`) that "trusts" requests just because they come from inside
the network. Three quick-fill buttons aim the same vulnerable code at it three different
ways:

| Quick-fill button | Targets | What it proves |
|---|---|---|
| Internal passwords | `http://localhost:3200/internal/passwords` | the server can reach an internal route the browser itself never could |
| Local file read | `file://.env` | a URL-fetching feature can be redirected to read local files instead of the network |
| Cloud metadata | `http://169.254.169.254/latest/meta-data/` | the exact request that, on a real AWS/GCP/Azure VM, returns live instance credentials |

> The "Local file read" button reads the demo's own `SSRF/.env` — a fake-secrets file
> with obviously-placeholder credentials (e.g. `RAZORPAY_KEY=JKDSFALKJSDFLK...`), checked
> into this repo specifically so the demo works out of the box. It's the one `.env` file
> in this repo that *is* tracked — see [Responsible use](#responsible-use).

**The fix — five plain `if` checks, in order, in `checkUrlIsSafe()`:**

1. Protocol allowlist (only `http:`/`https:` — blocks `file://`, `ftp://`, `gopher://`)
2. Loopback check (blocks `localhost`, `127.0.0.1`, `::1`)
3. Private IP ranges (`192.168.*`, `10.*`, `172.16.0.0–172.31.255.255`)
4. Cloud metadata IP (`169.254.169.254`, specifically)
5. Domain allowlist — only `example.com`, `httpbin.org`, `jsonplaceholder.typicode.com`,
   and `youtube.com` may be fetched; everything else is denied by default

No library, no magic — every check is a few readable lines you can walk through out loud.

**Run it:**

```bash
cd SSRF
npm install
npm start
```

Open **http://localhost:3200**. Toggle VULNERABLE/SAFE and try the three quick-fill
payloads against each mode, then try a URL that *is* on the allowlist (e.g.
`https://httpbin.org/get`) in SAFE mode to see a request that's allowed straight through.

---

### 5. DDoS & Rate Limiting

**Folder:** [`DDoS-Rate-Limiting/`](./DDoS-Rate-Limiting) · **Full write-up:**
[`DDoS-Rate-Limiting/README.md`](./DDoS-Rate-Limiting/README.md)

**What you'll learn:** what an unprotected endpoint does when it's hit with a burst of
concurrent requests, what `express-rate-limit` actually changes (one middleware line),
and the genuinely useful caveat that a per-IP limit can't tell a malicious burst apart
from a real user sharing that IP — rate limiting protects the *server*, not necessarily
that one unlucky legitimate request.

**What's inside:** one server, one endpoint under attack (`/api/data`, simulating 200ms
of real work), and a live tile grid that fills in as 50 concurrent requests land — green
for `200`, red for `429`.

**Run it:**

```bash
cd DDoS-Rate-Limiting
npm install
npm start
```

Open **http://localhost:6001**. Toggle UNPROTECTED/PROTECTED, click **"Fire DDoS Burst (50
requests)"**, then click **"Single Legitimate Request"** while the burst's effects are
still active — that's the teaching moment.

---

## Suggested learning path

The five modules are fully independent — run them in any order — but if you're going
through the whole repo for the first time, this order builds concepts on top of each
other naturally:

1. **XSS** — the most intuitive starting point: user input running as code, entirely in
   the browser.
2. **CSRF** — introduces cookies, sessions, and same-site vs. cross-site as a security
   boundary.
3. **Clickjacking** — reuses the session/cookie mental model from CSRF, but attacks the
   *UI* instead of forging a request directly.
4. **SSRF** — moves the trust boundary to the server: now the *server itself* is tricked
   into acting on the attacker's behalf.
5. **DDoS & Rate Limiting** — shifts from "can an attacker do something they shouldn't"
   to "can an attacker stop everyone else from doing what they should" — availability
   instead of confidentiality/integrity.

## Putting it all together: what a secure app looks like

Each module above fixes *one* class of attack in isolation. But you don't ship five
separate fixes — you ship one application that has to withstand all of them at once. So
how do these mitigations combine into a single, coherent posture?

First, the honest part. **There is no such thing as an app that's immune to every
attack.** Anyone who tells you otherwise is selling something. Real security isn't a wall
you finish building; it's a stack of independent layers, each assuming the one in front of
it might fail. The goal isn't perfection — it's **defense in depth**: making an attacker
get *everything* right while you only have to get *one* of several overlapping defenses
right. A payload that slips past your output-escaping still hits a CSP that won't run it.
A forged request that somehow carries a valid cookie still fails the CSRF-token check.
That redundancy *is* the security.

The second idea that ties all five modules together: **every one of these attacks is the
abuse of a trust assumption.**

| Module | The trust being abused |
|---|---|
| **XSS** | the browser trusts that text the page inserts into the DOM isn't secretly code |
| **CSRF** | the server trusts that a request carrying a valid cookie was intended by the user |
| **Clickjacking** | the user trusts that the button they see is the button they click |
| **SSRF** | an internal service trusts any request that comes from inside the network |
| **DDoS** | the server trusts that each incoming request is a real user worth serving |

A secure application is one that **stops trusting by default** at every one of those
boundaries, and instead *verifies*. Here's what that looks like, layer by layer.

### Layer 1 — Browser-enforced HTTP headers (your cheapest, strongest defense)

These cost a few lines of middleware and are enforced by the *browser*, not your app code,
so they hold even when an application-level check is forgotten. [`helmet`](https://helmetjs.github.io/)
sets most of them sanely in one call:

| Header | Stops | Covered in |
|---|---|---|
| `Content-Security-Policy` (no `unsafe-inline`, nonce/hash for scripts) | injected scripts from executing at all | [XSS](#1-cross-site-scripting-xss) |
| `frame-ancestors 'none'` (CSP) + `X-Frame-Options: DENY` | your page being framed for clickjacking | [Clickjacking](#3-clickjacking--iframe-sandboxing) |
| `Strict-Transport-Security` (HSTS) | downgrade to plaintext HTTP / cookie theft on the wire | — |
| `X-Content-Type-Options: nosniff` | the browser MIME-sniffing a response into executable script | — |
| `Referrer-Policy` | leaking full URLs (and any tokens in them) to other sites | — |

### Layer 2 — Cookies & sessions that can't be replayed or stolen

The CSRF and XSS modules both hinge on cookie behavior. A secure session cookie sets all
three of these, each closing a different door:

- **`HttpOnly`** — JavaScript can't read it, so an XSS payload can't exfiltrate the
  session (this is why the XSS module's `document.cookie` theft is so much less useful
  against a properly-flagged cookie).
- **`Secure`** — only ever sent over HTTPS, so it can't be sniffed on the network.
- **`SameSite=Strict`** (or `Lax`) — not attached to cross-site requests, which is the
  [CSRF module's](#2-cross-site-request-forgery-csrf) entire defense, for free.

On top of that, every **state-changing** request (`POST`/`PUT`/`DELETE`) carries an
**anti-CSRF token** that the attacker's site has no way to read — so even if `SameSite`
were ever bypassed, the request still fails.

### Layer 3 — Never trust input; always escape output; allowlist what you fetch

This is the application-code layer, and it's where most real bugs actually live:

- **Escape on output, contextually.** Treat all user input as data, never code:
  `textContent` over `innerHTML`, framework auto-escaping (and a hard ban on
  `dangerouslySetInnerHTML` with user input), and DOMPurify when you genuinely must render
  user HTML — all from the [XSS module](#1-cross-site-scripting-xss).
- **Never feed user input to an interpreter.** No `eval()`, no string-built SQL — use
  `JSON.parse()` and parameterized queries instead.
- **Allowlist, don't blocklist, for server-side fetches.** The [SSRF module's](#4-server-side-request-forgery-ssrf)
  `checkUrlIsSafe()` is the template: enforce a protocol allowlist, block loopback/private/metadata
  IPs, and ideally restrict to a known set of domains. Default to *deny*.
- **Validate every input against an expected shape** (type, length, format) at the
  boundary, before it reaches your logic.

### Layer 4 — Stay available under load

Confidentiality and integrity don't matter if the service is down. **Rate-limit** every
public endpoint ([DDoS module](#5-ddos--rate-limiting)) — but remember its honest caveat:
per-IP limiting protects the *server*, not every individual request, and serious
volumetric attacks are absorbed upstream at the CDN/WAF edge (Cloudflare, etc.), not in
your Node process.

### What it looks like in code

Most of Layers 1, 2, and 4 collapse into a few lines of middleware at the top of the app —
the foundation every route then inherits:

```js
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const session = require('express-session');

const app = express();

// Layer 1 — security headers, browser-enforced (see XSS + Clickjacking modules)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],     // NO 'unsafe-inline' — add a per-request nonce instead
      objectSrc:  ["'none'"],
      frameAncestors: ["'none'"], // can't be framed → no clickjacking
    },
  },
  // helmet also sets HSTS, nosniff, Referrer-Policy, and X-Frame-Options for you
}));

// Layer 2 — session cookies that resist theft (XSS) and replay (CSRF)
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: 'strict' },
}));

// Layer 4 — rate limiting on public endpoints (see DDoS module)
app.use('/api/', rateLimit({ windowMs: 60_000, max: 100 }));

// Layer 3 still lives in each route: escape output, validate input,
// require a CSRF token on writes, and allowlist any server-side fetch.
```

### The one-glance checklist

If you remember nothing else, a "secure enough" app gets all of these right — and notice
that **every attack is stopped in more than one place**, which is the whole point:

| Attack | Primary defense | Backstop (defense in depth) |
|---|---|---|
| **XSS** | escape/sanitize output (`textContent`, DOMPurify) | CSP refuses to run injected scripts; `HttpOnly` stops cookie theft |
| **CSRF** | `SameSite=Strict` cookies | per-request anti-CSRF token on all writes |
| **Clickjacking** | `frame-ancestors 'none'` / `X-Frame-Options: DENY` | `SameSite` cookies blunt what a hijacked click can even do |
| **SSRF** | allowlist URLs; block private/metadata IPs | least-privilege network egress; no creds on the metadata endpoint |
| **DDoS** | per-IP rate limiting | upstream CDN/WAF; timeouts, payload-size limits, autoscaling |

And cutting across all of them, the operational basics that aren't a single module but
hold the whole thing up: **serve everything over HTTPS, keep dependencies patched** (most
real-world breaches are a known CVE in something you `npm install`ed, not a clever new
exploit), **run with least privilege**, **never log or expose secrets**, and **assume any
layer can fail** — which is exactly why there's always another one behind it.

## Repo structure

```
security/
├── XSS/                     # 1. Cross-Site Scripting
├── CSRF/                     # 2. Cross-Site Request Forgery (bank + attacker servers)
├── IFrame Protection/        # 3. Clickjacking + iframe sandbox (bank + attacker servers)
├── SSRF/                     # 4. Server-Side Request Forgery
├── DDoS-Rate-Limiting/       # 5. DDoS & rate limiting
├── DESIGN.md                 # Shared visual design tokens used by some module UIs
└── README.md                 # You are here
```

Each module folder is a fully independent npm project (its own `package.json`,
`node_modules`, and README) — there is no root-level install step.

## Shared design system

[`DESIGN.md`](./DESIGN.md) documents a Vercel-inspired design token system — colors,
type scale, spacing, border radii, shadows, and component specs. The **CSRF** and
**IFrame Protection** demos build their UI directly from these tokens (see the CSS
variables at the top of their `public/styles.css`), so their bank/attacker pages share a
consistent, polished look. The **XSS**, **SSRF**, and **DDoS-Rate-Limiting** demos use
their own lightweight, standalone styling instead, since their UIs are simpler
single-page tools rather than multi-page "real site" mockups.

If you add a new module that benefits from looking like a real banking/dashboard page,
reuse the tokens in `DESIGN.md` rather than inventing new colors — that's what keeps the
demos feeling like one coherent project instead of five unrelated ones.

## Troubleshooting

- **Port already in use** — Most servers use a hardcoded port (see each module's README
  for the exact number). `XSS` and `SSRF` honor a `PORT` environment variable
  (`PORT=3001 node server.js`); for the others, edit the `PORT` constant near the top of
  the relevant `server.js`.
- **`bank.localhost` / `evil.localhost` / `yourbank.com`-style hostnames won't resolve** —
  These rely on the browser's own DNS resolver treating any `*.localhost` hostname as
  `127.0.0.1` per RFC 6761. This works out of the box in every modern browser; no
  `/etc/hosts` changes needed. If it still fails, try a different browser before editing
  system DNS config.
- **An `alert()` you expected never shows up in the clickjacking demo** — Chrome 92+
  silently no-ops `alert()`/`confirm()`/`prompt()` from cross-origin iframes. That's
  expected and is called out directly in the IFrame Protection README — look for the
  on-page proof (a label/text change) instead of a dialog.
- **Playwright tests fail to launch a browser** — `npm install` in `CSRF` and
  `IFrame Protection` downloads a bundled Chromium automatically as part of installing
  the `playwright` devDependency. If that step was skipped or blocked by a network
  policy, run `npx playwright install chromium` inside that module folder and re-run
  `npm test`.
- **Cloud metadata payload in the SSRF demo doesn't do anything** — that's correct
  behavior outside a real cloud VM. The point of that quick-fill button is to show the
  *exact* request that, on AWS/GCP/Azure, would return live instance credentials — it's
  safe to click here precisely because this isn't a cloud VM.
- **Tab 4 (youtube.com) in the IFrame Protection demo stays blank or never loads** — that
  tab loads the real `youtube.com` over the network, so it needs an active internet
  connection; it'll simply hang or fail on an offline machine or a restrictive network.
  Tabs 1–3 and the sandbox demo are fully self-contained and don't need internet access.

## Roadmap — ideas for future modules

Not committed, just a starting list of OWASP-adjacent topics this repo doesn't cover yet.
If one of these interests you, open an issue to claim it before you start building, so
two people don't duplicate the work:

- SQL / NoSQL Injection
- Command Injection
- Insecure Direct Object References (IDOR) / Broken Access Control
- Authentication & Session Management flaws (weak password reset, session fixation)
- Security Misconfiguration & missing security headers
- Insecure Deserialization
- Server-Side Template Injection (SSTI)
- JWT vulnerabilities (`alg: none`, weak secrets, missing signature verification)
- Open Redirect
- Path Traversal
- Insecure CORS configuration
- Prototype Pollution
- Supply-chain / dependency vulnerabilities

Have a topic that isn't on this list? Propose it in an issue — this list is intentionally
not final.

## Contributing

Contributions are very welcome, whether that's a brand-new module, a fix to an existing
one, or just a clearer explanation in a README. This project is meant to be learned from
*and* learned by building, so adding a module is a great way to deepen your own
understanding of a topic.

### Adding a new module

To keep the repo feeling like one coherent project rather than five unrelated demos,
please follow the existing conventions:

1. **One self-contained folder, one topic.** Its own `package.json`, its own
   dependencies, runnable with `npm install && npm start` (or documented equivalent).
2. **A VULNERABLE/SAFE toggle in the UI**, not two separate pages, wherever the
   vulnerability can be demonstrated in a single app. If the attack genuinely requires
   two parties (like CSRF or clickjacking), use the two-server "victim + attacker"
   pattern instead.
3. **Real, working payloads** — no `// imagine this steals a cookie` comments. If a
   payload reads a cookie, it should really read `document.cookie`. If it can't safely
   exfiltrate data in a local demo, point it at an obviously fake destination (the
   existing modules use `attacker.com`, which always fails to resolve — that's the
   point, the attempt itself is the lesson).
4. **A module `README.md`** with four sections: **the vulnerability** (why it happens at
   a code level), **the attack** (exact click-by-click steps, and what to watch for in
   DevTools), **the fix** (the literal before/after code change), and **run
   instructions**. Use the existing module READMEs as templates.
5. **Keep dependencies minimal.** Plain Express plus whatever single library is actually
   the point of the lesson (e.g., `express-rate-limit`, `express-session`). Avoid pulling
   in a frontend framework — plain HTML/CSS/JS keeps the "this is the entire attack
   surface" framing intact.
6. **Tests are optional but appreciated.** If your demo has meaningful UI interaction,
   a small Playwright smoke test (see `CSRF/tests/verify.js` or
   `IFrame Protection/tests/ui-check.js` for examples) makes it easy for others to verify
   the fix still works after future edits.
7. **Update this root README** — add a row to the [table](#whats-covered-so-far) and a
   short subsection following the format used for the existing five modules.

### Workflow

1. Fork the repo and create a branch (`git checkout -b add-sql-injection-demo`).
2. Build and test your module locally — make sure `npm install` + the run command works
   from a clean clone.
3. Open a pull request describing what vulnerability it demonstrates and how to try it.
   Screenshots or a short clip of the VULNERABLE → SAFE toggle in action are a big help
   for reviewers.
4. Be responsive to review feedback — the bar is "could a complete beginner follow this
   without getting stuck," not perfection on the first pass.

Small contributions matter too: typo fixes, clearer wording, a missing run-instruction
edge case, or an additional mitigation worth documenting in an existing module are all
genuinely useful — you don't need to ship a whole new module to contribute.

## Responsible use

Every application in this repo is **intentionally insecure** for teaching purposes:

- Run everything on `localhost` only. Nothing here should ever be deployed to a public
  server, even temporarily.
- Don't point any of these techniques at a system you don't own or don't have explicit,
  written authorization to test. Practicing on your own local copy of these demos is the
  intended (and legal) use; using the same techniques against someone else's live site is
  not, and may be a criminal offense depending on your jurisdiction.
- Sample "secrets" (API keys, passwords, fake internal files) in these demos are
  intentionally fake placeholder values — never reuse them, and never put real credentials
  into any `.env` file in this repo. `.gitignore` excludes `.env` everywhere except one
  deliberate exception, `SSRF/.env`, which is tracked on purpose because it's the
  placeholder file the SSRF demo's "Local file read" payload is meant to read — its
  values are obvious garbage, not real keys.

## License

No license file has been added yet — please open an issue if you'd like to discuss
adding one (MIT is the likely default for a project like this). Until then, treat the
code as shared for personal learning and contribution within this repository.
