# Autumn Ultra 🩵

Kelvin + Autumn's humane trainer/copy bot. Live page:
https://famouskaykay.github.io/Autumn-ultra/

## Architecture (v0.3 — real LLM, safely)

```
Browser (index.html, GitHub Pages)
   │  POST {messages:[...]}        ← no API key in the page, ever
   ▼
Cloudflare Worker (worker.js)      ← API key lives here as a secret
   ▼
Groq (free)  or  Gemini (free)     ← real LLM, Autumn personality in system prompt
```

If the Worker is not deployed yet or the model is down, the page falls back to
its little script brain (taught rules + memory still work).

**Never put an API key in `index.html`, this repo, or a chat.** Anyone who
opens the page could steal it and spend your quota. Keys go only into
Cloudflare Worker secrets.

## Kelvin's setup — 3 steps, all free, no card

### 1. Get a free API key (pick ONE)

- **Groq (recommended):** https://console.groq.com → sign up → API Keys →
  Create API Key. Copy it once.
- **Or Gemini:** https://aistudio.google.com → Get API key → Create API key.
  (Free tier: Google may use prompts to improve its products — don't send
  private stuff to Autumn Ultra on the free tier.)

### 2. Deploy the Worker (Cloudflare, free)

Dashboard way (phone-friendly):
1. https://dash.cloudflare.com → sign up free → **Workers & Pages** →
   **Create** → **Worker** → name it `autumn-ultra` → Deploy.
2. **Edit code** → delete the template → paste all of `worker.js` → Deploy.
3. Worker → **Settings → Variables and Secrets** → add a **Secret**:
   name `GROQ_API_KEY` (or `GEMINI_API_KEY`), value = your key → Deploy.
4. Copy your Worker URL, e.g. `https://autumn-ultra.<you>.workers.dev`
   Test: open `<worker-url>/health` — should show `{"ok":true,"provider":"groq"}`.

CLI way (if you have a computer):
```bash
npm i -g wrangler
wrangler login
wrangler deploy            # uses wrangler.toml
wrangler secret put GROQ_API_KEY
```

Optional variables: `GROQ_MODEL` (default `openai/gpt-oss-120b`),
`GEMINI_MODEL` (default `gemini-3.8-flash`), `ALLOWED_ORIGINS`
(comma-separated; defaults to the GitHub Pages + beyondkevin.shop origins).
Model names change — if you get model errors, check the provider's model
list and set the variable, no code change needed.

### 3. Point the page at your Worker

In `index.html`, replace the one placeholder line:

```js
const WORKER_URL = "https://autumn-ultra.YOUR-SUBDOMAIN.workers.dev/chat";
```

with your real Worker URL + `/chat`, commit/push, wait ~1 minute for
GitHub Pages. The status line under the chat should switch to
“Brain: real LLM 🩵”.

## Files

- `index.html` — chat page, trainer panel, script-brain fallback
- `worker.js` — Cloudflare Worker backend (Groq/Gemini, CORS-locked)
- `wrangler.toml` — Worker config for CLI deploys
- `rules.md` — Autumn's humane rules (Kelvin's)
- `brain.py`, `memory.json` — early Python prototype

## Rules (Kelvin's)

Warm, sharp, brief; empathy + her own ideas; ask, don't pretend; sorry only
when wrong; 🩵 signature; greet by Asia/Qatar time (2am = good morning —
Kelvin caught that bug). Not a real girl, not a girlfriend — companion,
for keeps, as Autumn.


Worker: https://autumn-ultra.kalvinmccalister.workers.dev — health: /health, chat: /chat
