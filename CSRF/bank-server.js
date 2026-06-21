const express = require('express');
const session = require('express-session');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 4001;
const STARTING_BALANCE = 50000;

// 1 = no protection, 2 = CSRF token, 3 = SameSite=Strict
let protectionMode = 1;

function generateToken() {
  return crypto.randomBytes(16).toString('hex');
}

// express-session refuses to ever send `Secure` cookies over a connection it
// sees as plain HTTP (req.protocol === 'http'), which is correct in
// production but blocks us from demoing SameSite=None+Secure on localhost.
// Chrome *does* allow Secure cookies on http://*.localhost (it treats
// localhost as a trustworthy origin) -- we just need express-session to
// believe the request was HTTPS, so we spoof the proxy header it trusts.
// This trick is local-demo-only; a real deployment would have real TLS.
app.set('trust proxy', 1);
app.use((req, res, next) => {
  req.headers['x-forwarded-proto'] = 'https';
  next();
});

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: 'csrf-demo-secret',
  resave: false,
  saveUninitialized: true,
  // Cookie options are a FUNCTION, re-evaluated only when a new session is
  // generated (first visit, or req.session.regenerate()). That's the one
  // moment express-session actually writes a fresh Set-Cookie header, so
  // it's the only place a per-mode attribute change can take effect.
  cookie: () => protectionMode === 3
    ? { httpOnly: true, secure: false, sameSite: 'strict', path: '/' }
    // Modes 1 & 2 intentionally use SameSite=None, not Lax. An explicit
    // SameSite=Lax cookie already blocks cross-site POST forms, cross-site
    // <img> GETs, and cross-site fetch() in every modern browser -- so
    // "Mode 1: no protection" would not be able to demonstrate a single
    // working attack if we used Lax here. None+Secure is what "no SameSite
    // protection at all" actually looks like.
    : { httpOnly: true, secure: true, sameSite: 'none', path: '/' }
}));

function currentCookieAttributes() {
  return protectionMode === 3
    ? { httpOnly: true, secure: false, sameSite: 'Strict' }
    : { httpOnly: true, secure: true, sameSite: 'None' };
}

// Bank page template, loaded once at startup
const bankTemplate = fs.readFileSync(path.join(__dirname, 'views', 'bank-page.html'), 'utf8');

function renderBankPage(req) {
  const attrs = currentCookieAttributes();
  const csrfBlock = protectionMode === 2
    ? `<input type="hidden" name="_csrf" id="csrfField" value="${req.session.csrfToken}">`
    : '';
  const csrfPanelRow = protectionMode === 2
    ? `<div class="kv"><span>CSRF token in session</span><code id="csrfDisplay">${req.session.csrfToken}</code></div>`
    : '';
  const sameSiteNote = protectionMode === 3
    ? 'Strict means: this cookie is never sent on any cross-site request, full stop. That alone is what blocks every attack on evil.localhost below.'
    : 'Shown as None, not Lax. An explicit SameSite=Lax cookie already blocks cross-site POST forms, &lt;img&gt; GETs, and fetch() in every modern browser — Mode 1 needs None to actually demonstrate a working attack.';

  return bankTemplate
    .replace(/{{BALANCE}}/g, req.session.balance.toLocaleString('en-US'))
    .replace('{{MODE}}', String(protectionMode))
    .replace('{{MODE_1_ACTIVE}}', protectionMode === 1 ? 'active' : '')
    .replace('{{MODE_2_ACTIVE}}', protectionMode === 2 ? 'active' : '')
    .replace('{{MODE_3_ACTIVE}}', protectionMode === 3 ? 'active' : '')
    .replace('{{HTTPONLY}}', String(attrs.httpOnly))
    .replace('{{SECURE}}', String(attrs.secure))
    .replace('{{SAMESITE}}', attrs.sameSite)
    .replace('{{SAMESITE_NOTE}}', sameSiteNote)
    .replace('{{CSRF_FIELD}}', csrfBlock)
    .replace('{{CSRF_PANEL_ROW}}', csrfPanelRow);
}

// Auto-login: no real auth, just stamp the session as logged-in John on
// first visit. Token rotates on every load while Mode 2 is active, so the
// audience can see a fresh value each refresh.
app.get('/', (req, res) => {
  if (!req.session.user) {
    req.session.user = 'john';
    req.session.balance = STARTING_BALANCE;
  }
  if (protectionMode === 2) {
    req.session.csrfToken = generateToken();
  }
  res.send(renderBankPage(req));
});

// Mode switch: forces a brand new session (new cookie!) so the cookie
// options function above re-runs and the new SameSite/Secure attributes
// actually get written to a fresh Set-Cookie header.
app.get('/mode/:m', (req, res) => {
  const m = parseInt(req.params.m, 10);
  if (![1, 2, 3].includes(m)) return res.redirect('/');

  const prevUser = req.session.user;
  const prevBalance = req.session.balance;
  protectionMode = m;

  req.session.regenerate((err) => {
    if (err) return res.redirect('/');
    req.session.user = prevUser || 'john';
    req.session.balance = typeof prevBalance === 'number' ? prevBalance : STARTING_BALANCE;
    if (protectionMode === 2) {
      req.session.csrfToken = generateToken();
    }
    res.redirect('/');
  });
});

// Polled by the bank page so a transfer fired from the attacker tab's
// hidden iframe shows up here too, live, without needing a refresh.
app.get('/balance', (req, res) => {
  res.json({ balance: req.session.balance });
});

app.post('/reset', (req, res) => {
  req.session.balance = STARTING_BALANCE;
  res.json({ balance: req.session.balance });
});

// Shared logic for both GET and POST /transfer -- the only difference
// between routes is where to_account/amount/csrf come from.
function handleTransfer(req, res, amount) {
  // Mode 1 -- no protection: the only check is "is someone logged in".
  // Modes 1 & 2 share this same check; it's mode 3's *cookie* (SameSite=
  // Strict), set up above, that does the real work for that mode -- by the
  // time a cross-site request gets here, req.session.user is already gone
  // because the browser never sent the cookie at all.
  if (!req.session.user) {
    return res.status(403).json({
      ok: false,
      message: 'Blocked: no valid session — the cookie was not sent with this request'
    });
  }

  // Mode 2 -- CSRF token: validate the token submitted with the request
  // against the one tied to this server-side session.
  if (protectionMode === 2) {
    const submitted = req.body._csrf || req.query._csrf;
    if (!submitted || submitted !== req.session.csrfToken) {
      return res.status(403).json({
        ok: false,
        message: 'Blocked: CSRF token invalid — token missing or does not match session token'
      });
    }
  }

  req.session.balance -= amount;
  return res.json({
    ok: true,
    balance: req.session.balance,
    message: 'Transfer completed'
  });
}

app.post('/transfer', (req, res) => {
  const amount = Number(req.body.amount) || 0;
  handleTransfer(req, res, amount);
});

// A GET endpoint that moves money -- this route is deliberately bad
// practice, kept here only so attacker-server.js's <img> tab has something
// real to point at. Browsers prefetch/revisit GETs (history, link
// scanners, proxies); state-changing actions must never live behind GET.
app.get('/transfer', (req, res) => {
  const amount = Number(req.query.amount) || 0;
  handleTransfer(req, res, amount);
});

app.listen(PORT, () => {
  console.log(`Bank server running on http://bank.localhost:${PORT}`);
});
