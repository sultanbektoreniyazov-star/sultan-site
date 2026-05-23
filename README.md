# Sultan Realestate — public site

Personal broker landing page for Sultanbek Toreniyazov (Dubai real estate).
Static HTML/CSS/JS deployed on Netlify with a single serverless function that
funnels form submissions into the existing Sultan Bot stack:

```
Visitor ──fills form──► Netlify Function `/lead` ──┬──► Notion CLIENTS (CRM)
                                                    └──► Telegram bot → owner
```

## Files

- `index.html` — landing page (Russian, mobile-first).
- `styles.css` — styling.
- `main.js` — form submit handler.
- `netlify/functions/lead.js` — receives the form, writes to Notion, pings Telegram.
- `netlify.toml` — Netlify build & header config.

## Required Netlify environment variables

| Name                 | Where to get it                                   |
|----------------------|---------------------------------------------------|
| `NOTION_API_KEY`     | Same value as `/opt/sultan-bot/.env` on the VPS.  |
| `NOTION_DB_CLIENTS`  | Same value as the bot uses.                       |
| `TELEGRAM_BOT_TOKEN` | Same bot token as `@sultan182_bot`.               |
| `TELEGRAM_USER_ID`   | Owner's numeric Telegram id.                      |

Set them under **Site settings → Environment variables** in the Netlify UI.

## Placeholders to fill in `index.html` before going live

Search & replace:

- `PHONE_PLACEHOLDER` — work phone in international format **without `+`** (e.g. `971501234567`)
- `TELEGRAM_PLACEHOLDER` — Telegram username (without `@`)
- `INSTAGRAM_PLACEHOLDER` — Instagram handle (without `@`)
- `EMAIL_PLACEHOLDER` — public email
- `$XXM+` / `XX+` — stats in the hero section (closed deal volume / happy clients)

## Local preview

```bash
# Install Netlify CLI once
npm i -g netlify-cli

# From this directory
netlify dev
# Opens http://localhost:8888 with the function available at /.netlify/functions/lead
```
