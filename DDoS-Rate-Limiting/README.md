# DDoS & Rate Limiting Teaching Demo

A Node.js + Express demo showing what a flood of requests does to an
unprotected endpoint versus one guarded by `express-rate-limit`. Everything
runs on **one server, port 6001**.

> Note: port 6000 was avoided because Chrome, Edge, and Safari all treat it
> as an "unsafe port" (reserved for X11) and refuse to load it
> (`ERR_UNSAFE_PORT`). 6001 behaves identically and works everywhere.

## Endpoints

- `GET /api/data` — the endpoint under attack. Simulates 200ms of real work
  and returns `{ status, timestamp, requestNumber, mode }`.
  - **Unprotected mode**: no rate limiting, every request is processed.
  - **Protected mode**: capped at 10 requests per IP per minute via
    `express-rate-limit`. Once exceeded, returns `429` with
    `"Too many requests — rate limit exceeded. Try again in X seconds."`
- `GET /api/status` — lightweight health check, never rate limited. Returns
  `{ status, requestCount, mode }`. Used to prove the server stays responsive
  even while `/api/data` is under load.

## Run it

```
npm install
npm start
```

Open **http://localhost:6001**

## Using the demo

1. Toggle between **UNPROTECTED** (red) and **PROTECTED** (green) at the top
   of the page. This sets the live mode on the server.
2. Click **"Fire DDoS Burst (50 requests)"** — fires 50 concurrent requests
   to `/api/data` using `Promise.all`. Watch the tile grid fill in live:
   - Green tile = `200` success, with response time in ms.
   - Red tile = `429` rejected ("blocked").
3. Click **"Single Legitimate Request"** to simulate a real user trying to
   use the service at the same time. In protected mode, once the burst has
   used up the per-IP quota, the legitimate request gets blocked too — this
   is the teaching moment: rate limiting protects the server, but a shared
   limit can't tell a burst apart from a genuine user on the same IP.
4. Click **"Reset"** to clear the grid and counters.
5. Compare the **Code Panel** below — same handler, one added middleware.
6. Read the **Infrastructure Note** for where rate limiting fits relative to
   a CDN/edge layer in a real deployment.

## Files

```
server.js        Express server (under 60 lines) — both endpoints + rate limiter
public/index.html  Demo page markup (3 sections)
public/style.css   Light theme styling
public/app.js      Burst firing, tile rendering, mode toggle, status polling
```
