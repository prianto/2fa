# Simple 2FA App

A tiny Node app that shows a rotating 6-digit code (TOTP, RFC 6238: SHA-1, 6 digits, 30 s), like Authy or Google Authenticator. The vessel app backend calls it to confirm the code a user typed.

No dependencies. Requires Node 18+.

## Run

```bash
node server.js
```

Open http://127.0.0.1:4000 to see the code. Click the code to copy it. Use the top-right button to switch light/dark (follows the system by default).

## Run with PM2

From inside the simple-2fa-app folder, with .env next to ecosystem.config.cjs:

```
npm i -g pm2                      # once, if pm2 isn't installed
pm2 start ecosystem.config.cjs
```

You don't need to pass the env file. The config reads .env by itself when PM2 starts.

Useful commands:

```
pm2 status                                     # check it's online
pm2 logs simple-2fa-app                        # view logs
pm2 reload simple-2fa-app --update-env         # after editing .env
pm2 restart simple-2fa-app                     # plain restart
pm2 stop simple-2fa-app
pm2 delete simple-2fa-app                      # remove from PM2
```

To start it automatically when the machine boots:

```
pm2 save
pm2 startup        # run the command it prints (on Windows, use pm2-installer or Task Scheduler instead)
```

## Settings (environment variables)

| Variable         | Default                 | Purpose                                                                 |
| ---------------- | ----------------------- | ----------------------------------------------------------------------- |
| `PORT`           | `4000`                  | Port to listen on                                                       |
| `HOST`           | `127.0.0.1`             | Address to listen on                                                    |
| `TWO_FA_API_KEY` | `dev-2fa-key-change-me` | Key the vessel app must send in `x-api-key`                             |
| `TWO_FA_SECRET`  | generated               | Shared secret (hex). If unset, one is created in `.secret` on first run |

Keep `.secret` out of git. Change the API key for anything beyond a demo.

## API

`GET /api/code` returns the current code for the page:

```json
{ "code": "154732", "remaining": 15, "period": 30 }
```

`POST /api/verify` is for the vessel app backend. It needs the `x-api-key` header.

```bash
curl -X POST http://127.0.0.1:4000/api/verify \
  -H "x-api-key: dev-2fa-key-change-me" \
  -H "content-type: application/json" \
  -d '{"code":"154732"}'
# {"valid":true}
```

- Accepts the current code and one 30-second step either side.
- Each code works once; a replay returns `{"valid":false}`.
- Wrong or missing key returns 401.

## Vessel app setup

In `nuxt.config.ts`:

```ts
runtimeConfig: {
  twoFaUrl: "http://127.0.0.1:4000",
  twoFaApiKey: "dev-2fa-key-change-me",
}
```

Override with `NUXT_TWO_FA_URL` and `NUXT_TWO_FA_API_KEY` in the vessel app's `.env`. The API key must match this app's `TWO_FA_API_KEY`.

## Files

- `server.js`: HTTP server and API
- `totp.js`: TOTP code generation and checking
- `public/`: the code page (`index.html`, `style.css`, `app.js`)
