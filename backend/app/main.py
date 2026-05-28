from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import init_db
from .services.seed import seed
from .services.openrouter import gateway_status
from .routers import youth, employer, voice, analytics, matching


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await seed()
    yield


app = FastAPI(title="Lumen API", lifespan=lifespan)

settings = get_settings()
# Explicit allow-list of canonical origins (localhost + the FRONTEND_ORIGIN
# you set in your hosted env). The regex additionally allows every Vercel
# preview deployment so any branch/PR preview can talk to the API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:3000", "http://localhost:3001"],
    allow_origin_regex=r"^https://([a-z0-9-]+\.)*vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {"status": "ok", "llm": gateway_status()}


app.include_router(youth.router)
app.include_router(employer.router)
app.include_router(voice.router)
app.include_router(analytics.router)
app.include_router(matching.router)
