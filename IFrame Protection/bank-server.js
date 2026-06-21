const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

app.use(express.static(path.join(__dirname, 'public'))); // serves /styles.css

// Single shared balance across every tab/iframe hitting this server, so a
// transfer triggered through a hijacked click on evil.com shows up on a
// plain localhost:3001 tab too -- proving the click had a real effect.
const TRANSFER_AMOUNT = 1000;
let balance = 8412.50;

app.get('/api/balance', (req, res) => {
  res.json({ balance });
});

app.post('/api/transfer', (req, res) => {
  balance = Math.max(0, balance - TRANSFER_AMOUNT);
  res.json({ balance });
});

// HTML templates are loaded once at startup, not on every request
const bankTemplate = fs.readFileSync(path.join(__dirname, 'views', 'bank-page.html'), 'utf8');
const sandboxPage = fs.readFileSync(path.join(__dirname, 'views', 'sandbox-demo.html'), 'utf8');

// Fills in the URL + protection status shown at the top of each bank page
function renderBankPage(url, status, statusClass) {
  return bankTemplate
    .replace('{{URL}}', url)
    .replace('{{STATUS}}', status)
    .replace('{{STATUS_CLASS}}', statusClass);
}

app.get('/unprotected', (req, res) => {
  // No header set at all -> any site, including evil.com, can load this page in an iframe
  res.send(renderBankPage('http://localhost:3001/unprotected', 'No protection', 'none'));
});

app.get('/x-frame-options', (req, res) => {
  res.set('X-Frame-Options', 'DENY'); // <-- this line blocks ALL framing of this response
  res.send(renderBankPage('http://localhost:3001/x-frame-options', 'X-Frame-Options: DENY', 'protected'));
});

app.get('/csp-protected', (req, res) => {
  res.set('Content-Security-Policy', "frame-ancestors 'none'"); // <-- modern replacement for X-Frame-Options
  res.send(renderBankPage('http://localhost:3001/csp-protected', "Content-Security-Policy: frame-ancestors 'none'", 'protected'));
});

app.get('/sandbox-demo', (req, res) => {
  res.send(sandboxPage);
});

app.listen(PORT, () => {
  console.log(`Bank server (yourbank.com) running on http://localhost:${PORT}`);
});
