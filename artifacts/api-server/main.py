import os
import re
import logging
import time
from typing import Any

import httpx
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("telegram_gateway")

TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "")
API_KEY = os.environ.get("API_KEY", "")
TELEGRAM_API_BASE = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}"
REQUEST_TIMEOUT = 30.0
MAX_PAYLOAD_SIZE = 1 * 1024 * 1024
METHOD_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9]{1,63}$")

app = FastAPI(title="Telegram Gateway", version="1.0.0")


def verify_api_key(x_api_key: str | None) -> None:
    if not x_api_key or x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing X-API-Key")


def telegram_url(method: str) -> str:
    return f"{TELEGRAM_API_BASE}/{method}"


async def call_telegram(method: str, payload: dict[str, Any]) -> dict[str, Any]:
    if "chat_id" not in payload:
        payload["chat_id"] = TELEGRAM_CHAT_ID

    url = telegram_url(method)
    logger.info("Calling Telegram API method=%s chat_id=%s", method, payload.get("chat_id"))
    t0 = time.monotonic()

    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        try:
            resp = await client.post(url, json=payload)
        except httpx.TimeoutException as exc:
            logger.error("Telegram API timeout method=%s error=%s", method, exc)
            raise HTTPException(status_code=504, detail=f"Telegram API timeout: {exc}")
        except httpx.RequestError as exc:
            logger.error("Telegram API request error method=%s error=%s", method, exc)
            raise HTTPException(status_code=502, detail=f"Telegram API request error: {exc}")

    elapsed = time.monotonic() - t0
    logger.info("Telegram API response method=%s status=%s elapsed=%.2fs", method, resp.status_code, elapsed)

    try:
        data = resp.json()
    except Exception:
        logger.error("Telegram API non-JSON response method=%s body=%s", method, resp.text[:200])
        raise HTTPException(status_code=502, detail="Non-JSON response from Telegram API")

    return data


@app.get("/api/")
@app.get("/api")
async def root():
    return {"service": "Telegram Gateway", "status": "running"}


@app.get("/api/health")
@app.get("/api/healthz")
async def health():
    return {"status": "ok"}


@app.post("/api/send")
async def send_message(
    request: Request,
    x_api_key: str | None = Header(default=None),
):
    verify_api_key(x_api_key)

    body_bytes = await request.body()
    if len(body_bytes) > MAX_PAYLOAD_SIZE:
        raise HTTPException(status_code=413, detail="Payload too large")

    try:
        data: dict[str, Any] = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")

    msg_type = data.get("type")
    if not msg_type:
        raise HTTPException(status_code=400, detail="Missing required field: type")

    logger.info("POST /api/send type=%s", msg_type)

    try:
        match msg_type:
            case "text":
                payload: dict[str, Any] = {"text": data["text"]}
                if "parse_mode" in data:
                    payload["parse_mode"] = data["parse_mode"]
                if "reply_markup" in data:
                    payload["reply_markup"] = data["reply_markup"]
                result = await call_telegram("sendMessage", payload)

            case "photo":
                payload = {"photo": data["photo"]}
                if "caption" in data:
                    payload["caption"] = data["caption"]
                if "parse_mode" in data:
                    payload["parse_mode"] = data["parse_mode"]
                result = await call_telegram("sendPhoto", payload)

            case "document":
                payload = {"document": data["document"]}
                if "caption" in data:
                    payload["caption"] = data["caption"]
                if "parse_mode" in data:
                    payload["parse_mode"] = data["parse_mode"]
                result = await call_telegram("sendDocument", payload)

            case "video":
                payload = {"video": data["video"]}
                if "caption" in data:
                    payload["caption"] = data["caption"]
                if "parse_mode" in data:
                    payload["parse_mode"] = data["parse_mode"]
                result = await call_telegram("sendVideo", payload)

            case "audio":
                payload = {"audio": data["audio"]}
                if "caption" in data:
                    payload["caption"] = data["caption"]
                if "parse_mode" in data:
                    payload["parse_mode"] = data["parse_mode"]
                result = await call_telegram("sendAudio", payload)

            case "voice":
                payload = {"voice": data["voice"]}
                if "caption" in data:
                    payload["caption"] = data["caption"]
                result = await call_telegram("sendVoice", payload)

            case "sticker":
                payload = {"sticker": data["sticker"]}
                result = await call_telegram("sendSticker", payload)

            case "media_group":
                payload = {"media": data["media"]}
                result = await call_telegram("sendMediaGroup", payload)

            case _:
                raise HTTPException(status_code=400, detail=f"Unsupported message type: {msg_type}")

    except HTTPException:
        raise
    except KeyError as exc:
        raise HTTPException(status_code=400, detail=f"Missing required field: {exc}")

    if not isinstance(result, dict):
        return {"success": False, "error": "Unexpected Telegram API response"}

    if not result.get("ok"):
        error_desc = result.get("description", "Unknown Telegram error")
        logger.error("Telegram API error type=%s error=%s", msg_type, error_desc)
        return JSONResponse(
            status_code=502,
            content={"success": False, "error": error_desc},
        )

    tg_result = result.get("result")
    message_id = None
    if isinstance(tg_result, dict):
        message_id = tg_result.get("message_id")
    elif isinstance(tg_result, list) and tg_result:
        message_id = tg_result[0].get("message_id")

    return {"success": True, "telegram_message_id": message_id}


@app.post("/api/telegram")
async def telegram_proxy(
    request: Request,
    x_api_key: str | None = Header(default=None),
):
    verify_api_key(x_api_key)

    body_bytes = await request.body()
    if len(body_bytes) > MAX_PAYLOAD_SIZE:
        raise HTTPException(status_code=413, detail="Payload too large")

    try:
        data: dict[str, Any] = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")

    method = data.get("method")
    if not method:
        raise HTTPException(status_code=400, detail="Missing required field: method")

    if not METHOD_RE.match(method):
        raise HTTPException(status_code=400, detail=f"Invalid Telegram API method name: {method}")

    payload: dict[str, Any] = dict(data.get("payload") or {})
    if "chat_id" not in payload:
        payload["chat_id"] = TELEGRAM_CHAT_ID

    logger.info("POST /api/telegram method=%s chat_id=%s", method, payload.get("chat_id"))

    result = await call_telegram(method, payload)
    return result


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception path=%s error=%s", request.url.path, exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "Internal server error"},
    )


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8080))
    reload = os.environ.get("NODE_ENV") == "development"
    logger.info("Starting Telegram Gateway on port %d (reload=%s)", port, reload)
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=reload)
