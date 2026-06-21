const express = require("express");
const fetch = require("node-fetch");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3200;
app.use(express.static(path.join(__dirname, "public")));

// Fake internal-only resource — this server can reach it because it lives
// "inside" the network; the public internet should never reach it directly.
app.get("/internal/passwords", (req, res) => {
  console.log("INTERNAL SERVICE ACCESSED");
  res
    .type("text/plain")
    .send(
      "Chrome nsingh abcdedf\n" +
        "SBI nsingh 34jkdjfah@ \n" +
        "YouTube nsingh dkalsfjdf@kjSWW\n" +
        "Instagram nsingh ksjdjfakdjhf@#jdhsfak@sdf",
    );
});

// VULNERABLE: fetches whatever URL the user gives, no checks at all.
app.get("/fetch-preview", async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send("Missing url parameter");
  try {
    if (url.startsWith("file://")) {
      // .env is a fake environment file
      const data = await fs.promises.readFile(
        url.replace("file://", ""),
        "utf8",
      );
      return res.type("text/plain").send(data);
    }
    const r = await fetch(url);
    res.type("text/plain").send(await r.text());
  } catch (err) {
    res.status(502).send(`Fetch failed: ${err.message}`);
  }
});

// Decides whether a URL is safe to fetch. Plain if/else on purpose, so
// every single check below can be explained line by line to an audience.
function checkUrlIsSafe(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "Blocked: not a valid URL";
  }

  // 1. Protocol allowlist — blocks file://, ftp://, gopher://, data: etc.
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
    return `Blocked by PROTOCOL check: "${parsed.protocol}" is not http/https`;
  const host = parsed.hostname.toLowerCase();
  // 2. Loopback — blocks the server calling itself (the passwords attack).
  if (host === "localhost" || host === "127.0.0.1" || host === "::1")
    return `Blocked by LOOPBACK check: "${host}" points back at this server`;
  // 3. Private network ranges (RFC1918) — blocks reaching the internal network.
  const isPrivate172 = /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host);
  if (host.startsWith("192.168.") || host.startsWith("10.") || isPrivate172)
    return `Blocked by PRIVATE-IP check: "${host}" is a private network address`;
  // 4. Cloud metadata IP — blocks the address clouds use to hand out credentials.
  if (host === "169.254.169.254")
    return `Blocked by METADATA check: "${host}" is the cloud metadata IP`;
  // 5. Domain allowlist — only known-good external hosts may be fetched.
  const allowed = [
    "example.com",
    "httpbin.org",
    "jsonplaceholder.typicode.com",
    "youtube.com",
  ];
  if (!allowed.includes(host))
    return `Blocked by ALLOWLIST check: "${host}" is not in [${allowed.join(", ")}]`;
  return null; // passed every check above — safe to fetch
}

// SAFE: same fetch, but every URL passes the checks above first.
app.get("/fetch-preview-safe", async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send("Missing url parameter");
  const blockReason = checkUrlIsSafe(url);
  if (blockReason) return res.status(403).send(blockReason);
  try {
    const r = await fetch(url);
    res.type("text/plain").send(await r.text());
  } catch (err) {
    res.status(502).send(`Fetch failed: ${err.message}`);
  }
});

app.listen(PORT, () =>
  console.log(`SSRF demo running at http://localhost:${PORT}`),
);
