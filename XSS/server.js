const express = require("express");
const crypto = require("crypto");
const path = require("path");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 4000;

// Current CSP demo state, changed live via GET /csp-mode from Mitigation 6.
let cspMode = "weak"; // 'weak' | 'strong' | 'report-only'
let cspNonce = crypto.randomBytes(12).toString("base64");

function buildCsp(mode) {
  // cdn.jsdelivr.net is explicitly allowlisted because that's where the page
  // loads the (legitimate, trusted) DOMPurify library from — everything else
  // stays locked to 'self'.
  if (mode === "strong") {
    return {
      name: "Content-Security-Policy",
      value: `default-src 'self'; script-src 'self' 'nonce-${cspNonce}' https://cdn.jsdelivr.net`,
    };
  }
  if (mode === "report-only") {
    return {
      name: "Content-Security-Policy-Report-Only",
      value: `default-src 'self'; report-uri /csp-report`,
    };
  }
  // weak (default) — 'unsafe-inline' defeats the point of having a CSP at all
  return {
    name: "Content-Security-Policy",
    // script will run and fetch will also work since connect-src *
    value: `connect-src *; default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net`,
    // value: `default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net`,
  };
}

// Browsers POST CSP violation reports as application/csp-report or
// application/reports+json, not application/json — accept all three.
app.use(
  express.json({
    type: [
      "application/json",
      "application/csp-report",
      "application/reports+json",
    ],
  }),
);

// app.use(cors());

// Demo "session" cookie — deliberately NOT HttpOnly, so document.cookie can
// read it client-side. That's the exact weakness the Session Hijack payload
// (Scenario 1) exploits; a real app would mark this HttpOnly to stop it.
app.use((req, res, next) => {
  if (!/(?:^|;\s*)session_id=/.test(req.headers.cookie || "")) {
    res.setHeader(
      "Set-Cookie",
      `session_id=demo-${crypto.randomBytes(8).toString("hex")}; Path=/`,
    );
  }
  next();
});

// Apply whatever CSP mode is currently selected to every response,
// including index.html — so toggling actually changes what the browser enforces.
app.use((req, res, next) => {
  const header = buildCsp(cspMode);
  res.setHeader(header.name, header.value);
  next();
});

app.use(express.static(path.join(__dirname, "public")));

app.get("/csp-mode", (req, res) => {
  const { mode } = req.query;
  console.log(mode);
  if (mode === "weak" || mode === "strong" || mode === "report-only") {
    cspMode = mode;
    if (mode === "strong") {
      cspNonce = crypto.randomBytes(12).toString("base64"); // fresh nonce per switch
    }
  }
  const header = buildCsp(cspMode);
  res.json({
    mode: cspMode,
    headerName: header.name,
    headerValue: header.value,
  });
});

app.post("/csp-report", (req, res) => {
  console.log("\n[CSP VIOLATION REPORT]", JSON.stringify(req.body, null, 2));
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`
XSS demo server running

  Open:  http://localhost:${PORT}

  - Toggle VULNERABLE / SAFE at the top of the page to switch innerHTML <-> textContent.
  - Scroll to Mitigation 6 to flip the CSP header between weak / strong / report-only.
  - CSP violation reports (report-only mode) will be logged right here in this terminal.
`);
});
