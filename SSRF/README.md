# SSRF Teaching Demo

A deliberately vulnerable Node.js + Express app for teaching Server-Side
Request Forgery (SSRF). Everything runs on **one server, port 3200**:

- **Link Preview** (`GET /fetch-preview` and `GET /fetch-preview-safe`) — the
  user pastes a URL, the server fetches it and shows the result. This is the
  feature under attack.
- **Fake internal service** (`GET /internal/passwords`) — simulates a
  sensitive internal resource (think: an admin panel, a metadata API, a
  database tool) that has no auth because it "trusts" that only servers on
  the internal network can ever reach it.

The browser can never request `/internal/passwords` directly in a real
internal-only setup — but the link-preview server can, because it lives on
the same network. SSRF abuses exactly that trust: the attacker can't reach
the internal resource themselves, so they make the server do it for them.

## Run it

```
npm install
npm start
```

Open **http://localhost:3200**

## Live demo script

1. Leave the toggle on **VULNERABLE** (red).
2. Click **"Internal passwords"**, click **Fetch**.
   Watch the terminal — it prints `INTERNAL SERVICE ACCESSED`. That line is
   the proof: a request from the browser just made the *server* reach an
   internal-only route the browser itself could never touch.
3. Click **"Local file read"** (`file://.env`), click **Fetch** — same
   broken code path, but now reading `.env`, a fake secrets file that
   sits next to `server.js` and is deliberately kept *outside* `public/`, so
   it's never reachable through normal static serving — only through this bug.
4. Click **"Cloud metadata"** (`http://169.254.169.254/latest/meta-data/`),
   click **Fetch** — this fails here because the demo isn't running on a real
   cloud VM. On AWS/GCP/Azure, that exact same request returns live instance
   credentials, which is the most damaging real-world version of this attack.
5. Flip the toggle to **SAFE** (green) and repeat steps 2-4. Each one is now
   blocked, and the response panel says exactly which check stopped it:
   protocol, loopback, private IP, metadata IP, or allowlist.
6. To show a request that *succeeds* in SAFE mode, type `https://httpbin.org/get`
   into the URL box and click Fetch — that host is on the allowlist, so it
   goes through untouched.

## How the fix works

`checkUrlIsSafe()` in `server.js` is five plain `if` checks, run in order,
each one returning a human-readable reason the moment it fails:

1. **Protocol allowlist** — only `http:`/`https:`; blocks `file://`, `ftp://`,
   `gopher://`, etc.
2. **Loopback check** — blocks `localhost`, `127.0.0.1`, `::1`.
3. **Private IP ranges** — blocks `192.168.*`, `10.*`, `172.16.0.0–172.31.255.255`.
4. **Cloud metadata IP** — blocks `169.254.169.254` specifically.
5. **Domain allowlist** — only `example.com`, `httpbin.org`,
   `jsonplaceholder.typicode.com`, and `youtube.com` may be fetched;
   everything else is denied by default.

No library, no magic — every line can be read aloud and explained.

## Files

- `server.js` — Express server: fake internal service, vulnerable route, safe
  route with the validation function above (kept under 80 lines)
- `.env` — fake secrets file (placeholder credentials only) used by the "Local file read" payload
- `public/index.html` — the demo page
- `public/style.css` — minimal light styling
- `public/app.js` — toggle, quick-fill buttons, fetch + render response
- `package.json`

## Why this matters

SSRF lets an attacker make the server issue requests on their behalf,
reaching things the attacker could never reach directly: internal admin
panels, databases, or — most famously — cloud metadata endpoints that hand
out credentials. The fix isn't "block URLs that look bad" — it's validating
protocol, resolving and rejecting private/internal destinations, and ideally
allowlisting only the hosts you actually need to fetch.
