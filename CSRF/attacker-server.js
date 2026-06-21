const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 4002;

app.use(express.static(path.join(__dirname, 'public')));

const attackerPage = fs.readFileSync(path.join(__dirname, 'views', 'attacker-page.html'), 'utf8');

app.get('/', (req, res) => {
  res.send(attackerPage);
});

app.listen(PORT, () => {
  console.log(`Attacker server running on http://evil.localhost:${PORT}`);
});
