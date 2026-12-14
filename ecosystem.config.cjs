// PM2 config. Reads .env itself, so it works on any Node version.
// Start: pm2 start ecosystem.config.cjs    Reload after .env change: pm2 reload simple-2fa-app --update-env
const fs = require("node:fs");
const path = require("node:path");

function loadEnv(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (value !== "") env[m[1]] = value;
  }
  return env;
}

module.exports = {
  apps: [
    {
      name: "2fapp",
      script: "server.js",
      cwd: __dirname,
      instances: 1, // keep at 1: replay protection is in memory
      autorestart: true,
      max_restarts: 10,
      env: { NODE_ENV: "production", ...loadEnv(path.join(__dirname, ".env")) },
      out_file: "logs/out.log",
      error_file: "logs/error.log",
      time: true,
    },
  ],
};
