const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3002;

app.use(express.static(path.join(__dirname, 'public'))); // serves /styles.css

// The whole attacker page (all 3 tabs) is static HTML, loaded once at startup
const attackerPage = fs.readFileSync(path.join(__dirname, 'views', 'attacker-page.html'), 'utf8');

app.get('/', (req, res) => {
  res.send(attackerPage);
});

app.listen(PORT, () => {
  console.log(`Attacker server (evil.com) running on http://localhost:${PORT}`);
});
