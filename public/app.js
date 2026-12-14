// app.js - polls the server for the current code and animates the countdown ring
const codeEl = document.getElementById("code");
const secondsEl = document.getElementById("seconds");
const barEl = document.getElementById("bar");
const timerEl = document.querySelector(".timer");
const hintEl = document.getElementById("hint");
const CIRCUMFERENCE = 100.53;

let current = "";

async function tick() {
  try {
    const res = await fetch("/api/code", { cache: "no-store" });
    const { code, remaining, period } = await res.json();
    current = code;
    codeEl.textContent = `${code.slice(0, 3)} ${code.slice(3)}`;
    secondsEl.textContent = remaining;
    barEl.style.strokeDashoffset = CIRCUMFERENCE * (1 - remaining / period);
    const ending = remaining <= 5;
    codeEl.classList.toggle("ending", ending);
    timerEl.classList.toggle("ending", ending);
  } catch {
    codeEl.textContent = "--- ---";
    secondsEl.textContent = "--";
  }
}

codeEl.addEventListener("click", async () => {
  if (!current) return;
  try {
    await navigator.clipboard.writeText(current);
    hintEl.textContent = "Copied!";
  } catch {
    hintEl.textContent = "Copy failed";
  }
  setTimeout(() => (hintEl.textContent = "Click the code to copy"), 1500);
});

// theme: system by default, toggle saves an explicit choice
const root = document.documentElement;
const media = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : media.matches;
const syncThemeClass = () => document.body.classList.toggle("is-dark", isDark());

document.getElementById("theme").addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch {}
  syncThemeClass();
});
media.addEventListener("change", syncThemeClass);
syncThemeClass();

tick();
setInterval(tick, 1000);
