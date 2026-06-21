let mode = "vuln";

const vulnBtn = document.getElementById("vulnBtn");
const safeBtn = document.getElementById("safeBtn");
const urlInput = document.getElementById("urlInput");
const statusLine = document.getElementById("statusLine");
const responsePanel = document.getElementById("responsePanel");

vulnBtn.addEventListener("click", () => {
  mode = "vuln";
  vulnBtn.classList.add("active");
  safeBtn.classList.remove("active");
});

safeBtn.addEventListener("click", () => {
  mode = "safe";
  safeBtn.classList.add("active");
  vulnBtn.classList.remove("active");
});

const quickfillBtns = document.querySelectorAll(".quickfill-btn");

// Highlights whichever quick-fill button's URL currently matches the input,
// so it's obvious which payload (if any) is loaded.
function syncQuickfillSelection() {
  quickfillBtns.forEach((b) => b.classList.toggle("selected", b.dataset.url === urlInput.value));
}

quickfillBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    urlInput.value = btn.dataset.url;
    syncQuickfillSelection();
  });
});

urlInput.addEventListener("input", syncQuickfillSelection);
syncQuickfillSelection();

document.getElementById("fetchBtn").addEventListener("click", async () => {
  const url = urlInput.value.trim();
  const endpoint = mode === "vuln" ? "/fetch-preview" : "/fetch-preview-safe";
  const modeLabel = mode === "vuln" ? "VULNERABLE" : "SAFE";

  statusLine.textContent = `Fetching via ${modeLabel} mode…`;
  responsePanel.textContent = "…";

  try {
    const res = await fetch(`${endpoint}?url=${encodeURIComponent(url)}`);
    const text = await res.text();
    statusLine.textContent = `${modeLabel} mode — HTTP ${res.status}`;
    responsePanel.textContent = text;
  } catch (err) {
    statusLine.textContent = `${modeLabel} mode — request failed`;
    responsePanel.textContent = err.message;
  }
});
