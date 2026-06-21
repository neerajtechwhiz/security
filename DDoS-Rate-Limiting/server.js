const express = require('express');
const rateLimit = require('express-rate-limit');

const app = express();
app.use(express.json());
app.use(express.static('public'));

let mode = 'unprotected';   // demo mode: 'unprotected' or 'protected'
let requestCount = 0;       // total requests handled by /api/data

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Rate limiter: caps each IP at 10 requests per 60s window
const limiter = rateLimit({
  windowMs: 60 * 1000,                 // 1 minute window
  max: 10,                             // 10 requests per IP per window
  standardHeaders: true,               // expose limit/remaining/reset headers
  legacyHeaders: false,                // skip deprecated X-RateLimit-* headers
  skip: () => mode === 'unprotected',  // bypass entirely unless in protected mode
  handler: (req, res) => {             // runs once the limit is exceeded
    const secondsLeft = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000));
    res.status(429).json({
      error: `Too many requests — rate limit exceeded. Try again in ${secondsLeft} seconds.`,
      retryAfter: secondsLeft
    });
  }
});

app.use('/api/data', limiter); // only the attacked endpoint is guarded

// Main endpoint being attacked: simulates 200ms of real work
app.get('/api/data', async (req, res) => {
  requestCount += 1;
  await delay(200); // simulate real work
  res.json({ status: 'ok', timestamp: Date.now(), requestNumber: requestCount, mode });
});

// Lightweight health check — never rate limited, used to prove the server is alive
app.get('/api/status', (req, res) => {
  res.json({ status: 'online', requestCount, mode });
});

app.get('/api/mode', (req, res) => {
  res.json({ mode });
});

// Switches the demo between unprotected and protected mode
app.post('/api/mode', (req, res) => {
  if (req.body.mode === 'protected' || req.body.mode === 'unprotected') {
    mode = req.body.mode;
  }
  res.json({ mode });
});

app.listen(6001, () => console.log('DDoS demo server running on http://localhost:6001'));
