import asyncio
import json
import logging
import os
import re
import tempfile
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List

import requests
from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage
from emergentintegrations.llm.openai import OpenAISpeechToText, OpenAITextToSpeech
from fastapi import APIRouter, FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

from storage import APP_NAME, get_object, put_object


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# One entry per collection: every field a route filters, sorts or dedupes on. Add the index in the same edit as the query.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("timestamp", DESCENDING)], name="timestamp_desc"),
    ],
    "tasks": [IndexModel([("client_id", ASCENDING), ("due_date", ASCENDING)], name="tasks_client_due")],
    "plots": [IndexModel([("client_id", ASCENDING), ("created_at", DESCENDING)], name="plots_client_created")],
    "sales": [IndexModel([("client_id", ASCENDING), ("sale_date", DESCENDING)], name="sales_client_date")],
    "photo_notes": [IndexModel([("client_id", ASCENDING), ("created_at", DESCENDING)], name="notes_client_created")],
    "files": [IndexModel([("id", ASCENDING)], name="files_id", unique=True)],
    "assistant_messages": [IndexModel([("client_id", ASCENDING), ("session_id", ASCENDING), ("created_at", ASCENDING)], name="assistant_history")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)

# Create the main app without a prefix
app = FastAPI()

# Probe endpoint for the deployer and pod health checks: root-level (not /api), no DB call.
@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str


class ClientModel(BaseModel):
    client_id: str = Field(min_length=8, max_length=100)


class TaskCreate(ClientModel):
    title: str = Field(min_length=1, max_length=160)
    crop: str = Field(default="", max_length=80)
    plot: str = Field(default="", max_length=80)
    due_date: str = Field(default="", max_length=40)
    priority: str = Field(default="medium", max_length=20)


class PlotCreate(ClientModel):
    name: str = Field(min_length=1, max_length=100)
    crop: str = Field(default="", max_length=80)
    area: str = Field(default="", max_length=40)


class SaleCreate(ClientModel):
    crop: str = Field(min_length=1, max_length=80)
    quantity: str = Field(default="", max_length=40)
    expected_price: str = Field(default="", max_length=40)
    market: str = Field(default="", max_length=100)
    sale_date: str = Field(default="", max_length=40)
    status: str = Field(default="planning", max_length=20)


class PhotoNoteCreate(ClientModel):
    file_id: str = Field(min_length=8, max_length=100)
    crop: str = Field(default="", max_length=80)
    plot: str = Field(default="", max_length=80)
    note: str = Field(default="", max_length=600)


class AssistantRequest(ClientModel):
    message: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="en", pattern="^(en|hi|mr)$")
    session_id: str | None = None


class TTSRequest(ClientModel):
    text: str = Field(min_length=1, max_length=4096)
    language: str = Field(default="en", pattern="^(en|hi|mr)$")

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks(limit: int = Query(20, ge=1, le=100)):
    status_checks = await db.status_checks.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return [StatusCheck(**status_check) for status_check in status_checks]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def client_from_header(client_id: str | None) -> str:
    value = (client_id or "").strip()
    if len(value) < 8 or len(value) > 100:
        raise HTTPException(status_code=400, detail="A valid device id is required")
    return value


async def list_client_documents(collection: str, client_id: str, limit: int = 50) -> list[dict[str, Any]]:
    return await db[collection].find({"client_id": client_id}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)


@api_router.get("/tasks")
async def get_tasks(client_id: str | None = Query(None), x_client_id: str | None = Header(None)):
    client_id = client_from_header(x_client_id or client_id)
    return await db.tasks.find({"client_id": client_id}, {"_id": 0}).sort([("completed", ASCENDING), ("due_date", ASCENDING)]).limit(100).to_list(100)


@api_router.post("/tasks")
async def create_task(payload: TaskCreate):
    record = payload.model_dump()
    record.update({"id": str(uuid.uuid4()), "completed": False, "created_at": now_iso()})
    await db.tasks.insert_one(record.copy())
    return record


@api_router.patch("/tasks/{task_id}")
async def toggle_task(task_id: str, completed: bool = Query(...), client_id: str = Query(...)):
    client_id = client_from_header(client_id)
    result = await db.tasks.update_one({"id": task_id, "client_id": client_id}, {"$set": {"completed": completed}})
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Task not found")
    return await db.tasks.find_one({"id": task_id, "client_id": client_id}, {"_id": 0})


@api_router.get("/plots")
async def get_plots(client_id: str | None = Query(None), x_client_id: str | None = Header(None)):
    client_id = client_from_header(x_client_id or client_id)
    return await list_client_documents("plots", client_id)


@api_router.post("/plots")
async def create_plot(payload: PlotCreate):
    record = payload.model_dump()
    record.update({"id": str(uuid.uuid4()), "created_at": now_iso()})
    await db.plots.insert_one(record.copy())
    return record


@api_router.get("/sales")
async def get_sales(client_id: str | None = Query(None), x_client_id: str | None = Header(None)):
    client_id = client_from_header(x_client_id or client_id)
    return await list_client_documents("sales", client_id)


@api_router.post("/sales")
async def create_sale(payload: SaleCreate):
    record = payload.model_dump()
    record.update({"id": str(uuid.uuid4()), "created_at": now_iso()})
    await db.sales.insert_one(record.copy())
    return record


@api_router.get("/photo-notes")
async def get_photo_notes(client_id: str | None = Query(None), x_client_id: str | None = Header(None)):
    client_id = client_from_header(x_client_id or client_id)
    return await list_client_documents("photo_notes", client_id)


MIME_TYPES = {
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
    "m4a": "audio/mp4",
    "mp3": "audio/mpeg",
    "webm": "audio/webm",
}


@api_router.post("/upload")
async def upload_file(file: UploadFile = File(...), client_id: str = Form(...)):
    client_id = client_from_header(client_id)
    data = await file.read()
    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File is too large")
    original = file.filename or "upload.bin"
    ext = original.rsplit(".", 1)[-1].lower() if "." in original else "bin"
    ext = ext if ext in MIME_TYPES else "bin"
    content_type = file.content_type or MIME_TYPES.get(ext, "application/octet-stream")
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/uploads/{client_id}/{file_id}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, content_type)
    except Exception as exc:
        logging.getLogger(__name__).exception("Storage upload failed: %s", exc)
        raise HTTPException(status_code=503, detail="Photo storage is temporarily unavailable") from exc
    record = {"id": file_id, "client_id": client_id, "storage_path": result["path"], "original_filename": original, "content_type": content_type, "size": result["size"], "is_deleted": False, "created_at": now_iso()}
    await db.files.insert_one(record.copy())
    return {"id": file_id, "content_type": content_type, "size": record["size"]}


@api_router.get("/files/{file_id}")
async def download_file(file_id: str, client_id: str = Query(...), x_client_id: str | None = Header(None)):
    client_id = client_from_header(x_client_id or client_id)
    record = await db.files.find_one({"id": file_id, "client_id": client_id, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    try:
        data, content_type = await run_in_threadpool(get_object, record["storage_path"])
    except Exception as exc:
        logging.getLogger(__name__).exception("Storage download failed: %s", exc)
        raise HTTPException(status_code=503, detail="Photo storage is temporarily unavailable") from exc
    return Response(content=data, media_type=record.get("content_type", content_type))


@api_router.post("/photo-notes")
async def create_photo_note(payload: PhotoNoteCreate):
    file_record = await db.files.find_one({"id": payload.file_id, "client_id": payload.client_id, "is_deleted": False}, {"_id": 0, "id": 1})
    if not file_record:
        raise HTTPException(status_code=404, detail="Photo not found")
    record = payload.model_dump()
    record.update({"id": str(uuid.uuid4()), "created_at": now_iso()})
    await db.photo_notes.insert_one(record.copy())
    return record


@api_router.get("/weather")
async def get_weather(lat: float = Query(20.5937, ge=-90, le=90), lon: float = Query(78.9629, ge=-180, le=180)):
    params = {"latitude": lat, "longitude": lon, "current": "temperature_2m,relative_humidity_2m,weather_code,rain", "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,rain_sum", "timezone": "auto", "forecast_days": 7}
    try:
        response = await run_in_threadpool(requests.get, "https://api.open-meteo.com/v1/forecast", params=params, timeout=12)
        response.raise_for_status()
        data = response.json()
    except Exception as exc:
        logging.getLogger(__name__).warning("Weather request failed: %s", exc)
        raise HTTPException(status_code=503, detail="Weather service is temporarily unavailable") from exc
    daily = data.get("daily", {})
    return {"current": data.get("current", {}), "daily": [{"date": date, "max": daily.get("temperature_2m_max", [])[index], "min": daily.get("temperature_2m_min", [])[index], "rain_probability": daily.get("precipitation_probability_max", [])[index], "rain_sum": daily.get("rain_sum", [])[index]} for index, date in enumerate(daily.get("time", []))], "timezone": data.get("timezone")}


SYSTEM_PROMPT = "You are KisanVikas, a careful farming assistant for small and medium farmers. Give practical, safe, concise guidance about crops, farm records, tasks, selling plans, weather preparation, pests, and soil. Never recommend unsafe pesticide mixing or claim a diagnosis from text alone. Ask one clarifying question when needed. Reply in the user's requested language: en=English, hi=Hindi, mr=Marathi. Use simple words and short bullets."


def new_chat(session_id: str, history: list[dict[str, str]]) -> LlmChat:
    return LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=session_id, system_message=SYSTEM_PROMPT, initial_messages=[{"role": "system", "content": SYSTEM_PROMPT}, *history]).with_model("openai", "gpt-4o")


@api_router.post("/assistant/stream")
async def assistant_stream(payload: AssistantRequest):
    session_id = payload.session_id or str(uuid.uuid4())
    history = await db.assistant_messages.find({"client_id": payload.client_id, "session_id": session_id}, {"_id": 0, "role": 1, "content": 1}).sort("created_at", ASCENDING).limit(40).to_list(40)
    await db.assistant_messages.insert_one({"id": str(uuid.uuid4()), "client_id": payload.client_id, "session_id": session_id, "role": "user", "content": payload.message, "created_at": now_iso()})
    chat = new_chat(session_id, history)

    async def events():
        response_parts: list[str] = []
        try:
            prompt = f"The user's language is {payload.language}. Answer in that language.\n\n{payload.message}"
            async for event in chat.stream_message(UserMessage(text=prompt)):
                if isinstance(event, TextDelta):
                    response_parts.append(event.content)
                    yield f"data: {json.dumps({'delta': event.content}, ensure_ascii=False)}\n\n"
                elif isinstance(event, StreamDone):
                    break
            answer = "".join(response_parts).strip()
            await db.assistant_messages.insert_one({"id": str(uuid.uuid4()), "client_id": payload.client_id, "session_id": session_id, "role": "assistant", "content": answer, "created_at": now_iso()})
            yield f"data: {json.dumps({'done': True, 'session_id': session_id}, ensure_ascii=False)}\n\n"
        except Exception as exc:
            logging.getLogger(__name__).exception("Assistant request failed: %s", exc)
            yield f"data: {json.dumps({'error': 'The farming assistant is unavailable right now. Please try again.'})}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@api_router.post("/transcribe")
async def transcribe(audio: UploadFile = File(...), language: str | None = Form(None)):
    data = await audio.read()
    if len(data) < 2048:
        return {"text": "", "reason": "too_short"}
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audio is larger than 25 MB")
    suffix = Path(audio.filename or "recording.m4a").suffix or ".m4a"
    stt = OpenAISpeechToText(api_key=os.environ["EMERGENT_LLM_KEY"])
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as temp:
        temp.write(data)
        temp.flush()
        with open(temp.name, "rb") as audio_file:
            result = await stt.transcribe(file=audio_file, model="gpt-4o-mini-transcribe", response_format="json", language=language, temperature=0)
    return {"text": (result.text or "").strip(), "reason": None}


def clean_for_tts(text: str) -> str:
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"[*_#>~|]", "", text)
    return re.sub(r"\s+", " ", text).strip()[:4096]


@api_router.post("/tts")
async def create_speech(payload: TTSRequest):
    voice = "alloy"
    tts = OpenAITextToSpeech(api_key=os.environ["EMERGENT_LLM_KEY"])
    try:
        audio = await tts.generate_speech(text=clean_for_tts(payload.text), model="tts-1", voice=voice, speed=1.0, response_format="mp3")
        file_id = str(uuid.uuid4())
        path = f"{APP_NAME}/audio/{payload.client_id}/{file_id}.mp3"
        result = await run_in_threadpool(put_object, path, audio, "audio/mpeg")
        record = {"id": file_id, "client_id": payload.client_id, "storage_path": result["path"], "content_type": "audio/mpeg", "size": result["size"], "is_deleted": False, "created_at": now_iso()}
        await db.files.insert_one(record.copy())
        return {"file_id": file_id}
    except Exception as exc:
        logging.getLogger(__name__).exception("TTS request failed: %s", exc)
        raise HTTPException(status_code=503, detail="Voice playback is temporarily unavailable") from exc

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())  # background: a big index build must not block boot

@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()  # stop a build still running before its client closes
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
