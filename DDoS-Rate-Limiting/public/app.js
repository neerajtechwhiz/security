const BURST_SIZE = 50;

const grid = document.getElementById('tile-grid');
const legitResult = document.getElementById('legit-result');
const statTotal = document.getElementById('stat-total');
const statSuccess = document.getElementById('stat-success');
const statBlocked = document.getElementById('stat-blocked');
const modeReadout = document.getElementById('mode-readout-text');
const btnUnprotected = document.getElementById('mode-unprotected');
const btnProtected = document.getElementById('mode-protected');

let success = 0;
let blocked = 0;

function updateStats() {
  statSuccess.textContent = success;
  statBlocked.textContent = blocked;
}

function setMode(mode) {
  btnUnprotected.classList.toggle('active', mode === 'unprotected');
  btnProtected.classList.toggle('active', mode === 'protected');
  modeReadout.textContent = mode === 'protected'
    ? 'PROTECTED — 10 requests/min per IP'
    : 'UNPROTECTED — no rate limiting';
}

async function switchMode(mode) {
  setMode(mode); // optimistic UI update
  await fetch('/api/mode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode })
  });
}

btnUnprotected.addEventListener('click', () => switchMode('unprotected'));
btnProtected.addEventListener('click', () => switchMode('protected'));

// Fire 50 fetches concurrently (Promise.all), updating each tile as it resolves
async function fireBurst() {
  resetResults();
  statTotal.textContent = BURST_SIZE;

  const tiles = [];
  for (let i = 0; i < BURST_SIZE; i++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    grid.appendChild(tile);
    tiles.push(tile);
  }

  const requests = tiles.map(async (tile) => {
    const start = performance.now();
    try {
      const res = await fetch('/api/data');
      const elapsed = Math.round(performance.now() - start);
      if (res.status === 200) {
        success++;
        tile.classList.add('success');
        tile.textContent = `${elapsed}ms`;
      } else {
        blocked++;
        tile.classList.add('blocked');
        tile.textContent = 'blocked';
      }
    } catch {
      blocked++;
      tile.classList.add('blocked');
      tile.textContent = 'error';
    }
    updateStats();
  });

  await Promise.all(requests); // all 50 fire simultaneously, resolve independently
}

async function fireLegitimate() {
  legitResult.textContent = 'Sending request...';
  legitResult.className = 'legit-result';
  const start = performance.now();
  try {
    const res = await fetch('/api/data');
    const elapsed = Math.round(performance.now() - start);
    if (res.status === 200) {
      legitResult.textContent = `Legitimate request succeeded in ${elapsed}ms.`;
      legitResult.className = 'legit-result success';
    } else {
      const body = await res.json();
      legitResult.textContent = `Legitimate request was blocked: ${body.error}`;
      legitResult.className = 'legit-result blocked';
    }
  } catch {
    legitResult.textContent = 'Legitimate request failed.';
    legitResult.className = 'legit-result blocked';
  }
}

function resetResults() {
  grid.innerHTML = '';
  success = 0;
  blocked = 0;
  statTotal.textContent = '0';
  legitResult.textContent = '';
  legitResult.className = 'legit-result';
  updateStats();
}

document.getElementById('btn-burst').addEventListener('click', fireBurst);
document.getElementById('btn-legit').addEventListener('click', fireLegitimate);
document.getElementById('btn-reset').addEventListener('click', resetResults);

// Poll the never-rate-limited health check to prove the server stays alive under load
async function pollStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    document.getElementById('status-text').textContent =
      `${data.status} — ${data.requestCount} requests handled`;
    setMode(data.mode);
  } catch {
    document.getElementById('status-text').textContent = 'unreachable';
  }
}

pollStatus();
setInterval(pollStatus, 2000);
