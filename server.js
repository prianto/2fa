// server.js - Simple 2FA App
// - GET  /             -> page with the rotating 6-digit code
// - GET  /api/code     -> { code, remaining, period } for the page
// - POST /api/verify   -> { valid } for the vessel app backend (needs API key)
import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { currentCode, verifyCode } from "./totp.js";

const ROOT = dirname(fileURLToPath(import.meta.url));

// Load .env next to this file (works on any Node version, handles CRLF and BOM).
// Variables already set in the environment win; empty values are ignored.
try {
  const text = readFileSync(join(ROOT, ".env"), "utf8").replace(/^\uFEFF/, "");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (value !== "" && process.env[m[1]] === undefined)
      process.env[m[1]] = value;
  }
} catch {
  // no .env file: use real environment variables / defaults
}

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || "127.0.0.1";
const API_KEY = process.env.TWO_FA_API_KEY || "dev-2fa-key-change-me";

// The shared TOTP secret. Generated once and kept in .secret so codes stay
// the same across restarts. Set TWO_FA_SECRET (hex) to override.
async function loadSecret() {
  if (process.env.TWO_FA_SECRET)
    return Buffer.from(process.env.TWO_FA_SECRET, "hex");
  const file = join(ROOT, ".secret");
  if (existsSync(file))
    return Buffer.from((await readFile(file, "utf8")).trim(), "hex");
  const secret = randomBytes(20);
  await writeFile(file, secret.toString("hex"), { mode: 0o600 });
  return secret;
}
const SECRET = await loadSecret();

// Each code works once: remember the last time step that was accepted.
let lastUsedStep = -1;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}

function readJson(req, limit = 1024) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > limit) reject(new Error("too large"));
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        reject(new Error("bad json"));
      }
    });
    req.on("error", reject);
  });
}

function apiKeyOk(req) {
  const given = Buffer.from(String(req.headers["x-api-key"] || ""));
  const expected = Buffer.from(API_KEY);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");

  try {
    if (req.method === "GET" && pathname === "/api/code") {
      return send(res, 200, currentCode(SECRET));
    }

    if (req.method === "POST" && pathname === "/api/verify") {
      if (!apiKeyOk(req)) return send(res, 401, { error: "unauthorized" });
      const { code } = await readJson(req);
      const step = verifyCode(SECRET, String(code ?? ""));
      const valid = step !== null && step > lastUsedStep;
      if (valid) lastUsedStep = step;
      console.log(
        `[verify] ${new Date().toISOString()} code=${code} -> ${valid ? "OK" : "rejected"}`,
      );
      return send(res, 200, { valid });
    }

    if (req.method === "GET") {
      const file = pathname === "/" ? "index.html" : pathname.slice(1);
      if (!MIME[extname(file)] || file.includes(".."))
        return send(res, 404, { error: "not found" });
      const path = join(ROOT, "public", file);
      if (!existsSync(path)) return send(res, 404, { error: "not found" });
      return send(res, 200, await readFile(path), MIME[extname(file)]);
    }

    send(res, 404, { error: "not found" });
  } catch (err) {
    send(res, 400, { error: err.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Simple 2FA App running at http://${HOST}:${PORT}`);
  if (!process.env.TWO_FA_API_KEY)
    console.log(
      "Using default API key - set TWO_FA_API_KEY for anything real.",
    );
});
