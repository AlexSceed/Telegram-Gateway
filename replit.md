# Telegram Gateway

A universal, secure HTTP gateway between Terrasoft Creatio 7.18.5 and the Telegram Bot API. Creatio sends structured or raw Telegram API calls to this service; the service authenticates, proxies, and returns the result — with no business logic of its own.

## Run & Operate

- `python3 /home/runner/workspace/artifacts/api-server/main.py` — start the gateway (port from `$PORT`, defaults to 8080)
- Workflow: `artifacts/api-server: API Server` — managed by Replit

## Stack

- Python 3.11 + FastAPI 0.136 + Uvicorn
- httpx for async HTTP calls to Telegram Bot API
- No database — pure stateless proxy

## Where things live

- `artifacts/api-server/main.py` — entire gateway service (all endpoints, auth, logging)
- `artifacts/api-server/requirements.txt` — Python dependencies
- `.replit-artifact/artifact.toml` — service port/path config

## Architecture decisions

- **Stateless proxy** — no DB, no queue. The service is pure transport; Creatio owns all business logic.
- **Two endpoint modes** — `/api/send` for typed messages (backward compat), `/api/telegram` for raw universal proxy.
- **chat_id injection** — if payload omits `chat_id`, the service fills it from `TELEGRAM_CHAT_ID` env var; if present, the caller's value wins.
- **Method name allowlist via regex** — only `^[a-zA-Z][a-zA-Z0-9]{1,63}$` method names are forwarded to Telegram, preventing injection.
- **1 MB payload limit** — guards against accidental oversized requests.

## Product

- `POST /api/send` — typed Telegram messages: text, photo, document, video, audio, voice, sticker, media_group, with `reply_markup` support and HTML parse mode.
- `POST /api/telegram` — universal proxy: any Telegram Bot API method, any payload. Creatio only needs to change its URL and add `X-API-Key`.
- `GET /api/healthz` — `{"status": "ok"}` — used by deployment health checks.
- `GET /api/` — `{"service": "Telegram Gateway", "status": "running"}`.

## Creatio integration

Minimal change required on Creatio side:
1. Replace `https://api.telegram.org/bot<TOKEN>/<METHOD>` with `https://<replit-domain>/api/telegram`
2. Move from per-request URL method to JSON body: `{"method": "sendMessage", "payload": {...}}`
3. Add header: `X-API-Key: <your key>`

## User preferences

- Service must be a pure transport layer — no business logic, no Creatio-specific code.
- Python / FastAPI stack.
- All credentials (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, API_KEY) stored as env vars.

## Gotchas

- Python packages must be installed via `python3 -m pip install` (not `pip` — not in PATH in Replit's NixOS).
- Run command uses absolute path: `python3 /home/runner/workspace/artifacts/api-server/main.py`.
- `NODE_ENV=development` triggers uvicorn `reload=True` automatically.
