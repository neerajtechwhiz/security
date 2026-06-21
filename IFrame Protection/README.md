# IFrame Protection — Clickjacking & Sandbox Demo

A teaching demo with two servers: a "bank" (victim) and an "attacker" (evil) site,
showing how clickjacking works and how `X-Frame-Options` / CSP `frame-ancestors`
stop it. Also includes a sandbox-attribute demo for safely embedding third-party
content.

## Setup

```bash
cd "IFrame Protection"
npm install
```

## Run (two terminals)

Terminal 1 — bank server (victim, port 3001):

```bash
npm run bank
```

Terminal 2 — attacker server (evil site, port 3002):

```bash
npm run attacker
```

Then open **http://localhost:3002** in your browser. The attacker page loads
iframes pointing at `http://localhost:3001/...` — both servers must be running.

## What to look at

### Tabs 1–3 — Clickjacking

| Tab | Bank route | Header sent | Result |
|---|---|---|---|
| 1. Basic Clickjacking | `/unprotected` | none | iframe loads, click is hijacked |
| 2. X-Frame-Options | `/x-frame-options` | `X-Frame-Options: DENY` | browser blocks the frame |
| 3. CSP frame-ancestors | `/csp-protected` | `Content-Security-Policy: frame-ancestors 'none'` | browser blocks the frame |

Each tab has a green "Click to claim your prize!" decoy button with an iframe
of the real bank page stacked exactly on top of it. Tick **"Show iframe
overlay"** to make the iframe semi-transparent with a red outline so the
audience can see it sitting there. On tabs 2 and 3 the box stays blank — the
browser refuses to render the framed content at all.

On tab 1, click through the overlay: the bank button's own label changes to
"✅ Transfer confirmed" — that's the proof the click landed on the real page,
not the decoy. (We don't rely on `alert()` for this: Chrome 92+ silently
no-ops `alert()`/`confirm()`/`prompt()` calls from cross-origin iframes, so a
modal dialog would never appear here even though the click genuinely went
through.)

The `X-Frame-Options` / `Content-Security-Policy` headers that block tabs 2
and 3 only show up in DevTools → Network → Response Headers — nothing about
them appears on the rendered page, so that's worth pointing out live during a
demo rather than building it into the page itself.

### Case 2 — Sandboxing third-party content

Visit **http://localhost:3001/sandbox-demo** (linked from any bank page, and
from the attacker page). Four iframes embed identical untrusted `srcdoc`
content that tries 5 things: run a script, `fetch()` an external URL, read
`document.cookie`, read/write `localStorage`, and open a popup. Only the
iframe's `sandbox` attribute changes between the four:

1. **No sandbox attribute** — everything succeeds.
2. **`sandbox` with no value** — the strictest setting. No tokens means no
   `allow-scripts`, so nothing inside the frame can run at all, not even the
   test script itself.
3. **`sandbox="allow-scripts"`** — scripts run, but cookie and localStorage
   access throw (opaque origin); popup is blocked.
4. **`sandbox="allow-scripts allow-same-origin"`** — cookie and localStorage
   access succeed again (the frame regains the page's real origin), because
   `allow-same-origin` cancels out the opaque-origin protection that
   `allow-scripts` alone relies on. Popup is still blocked since
   `allow-popups` wasn't granted — the sandbox is *nearly*, not fully,
   defeated. Chrome even prints its own warning about this combo in the
   console.

Each iframe reports its own results with `console.log` the moment it runs
them — open DevTools → Console before refreshing to watch them stream in
live. The colored ALLOWED/BLOCKED pills under each card update from the same
`postMessage` calls, so the page and the console always agree.

## Project structure

```
IFrame Protection/
  package.json
  bank-server.js        # port 3001 — victim site
  attacker-server.js    # port 3002 — evil site
  public/
    styles.css          # shared design-system stylesheet (served by both servers)
  views/
    bank-page.html       # shared template for the 3 bank routes
    attacker-page.html   # 3-tab clickjacking demo
    sandbox-demo.html    # Case 2 sandbox comparison
  tests/
    ui-check.js          # Playwright smoke test (responsiveness + interactivity)
```

## Design system

The UI follows the token system in `../DESIGN.md` (Vercel-inspired: Geist /
Geist Mono type, ink/canvas color scale, 4px spacing scale, pill buttons,
stacked-shadow cards). All tokens live in `public/styles.css` as CSS
variables — change them there to re-skin every page at once. Layout is fluid
(CSS Grid `auto-fit` for the sandbox columns, horizontally-scrolling tabs on
narrow screens, percentage-based clickjacking overlay) and was verified with
Playwright at 390px / 768px / 1440px viewports — no horizontal overflow at
any of them.

## Testing

A Playwright smoke test checks responsiveness (no horizontal overflow at
mobile/tablet/desktop) and interactivity (tab switching, overlay toggle,
the clickjacking click-through, the bank button, the sandbox test pills, and
that the sandbox results actually get logged to the console).
Both servers must already be running:

```bash
npm run bank
npm run attacker
npm test
```

## Notes

- All buttons are fake: clicking "Confirm Transfer" or "claim your prize"
  only triggers a visible UI change (no real transfer or prize logic).
- The `fetch()` test in the sandbox demo calls a public CORS-enabled test API
  (`jsonplaceholder.typicode.com`) — the `sandbox` attribute itself doesn't
  block network requests, only DOM/storage access tied to the page's origin,
  so fetch tends to succeed everywhere except the no-script "empty" column.
