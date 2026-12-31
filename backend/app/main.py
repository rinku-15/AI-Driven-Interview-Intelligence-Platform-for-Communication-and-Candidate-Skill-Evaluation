
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.database import engine, Base

# Import all required models
# These imports register models with SQLAlchemy metadata.
from app.models import (
    User,
    Resume,
    UserSession,
    PasswordReset,
    ResumeSkill,
    InterviewSession,
)

# Import routers
from app.routes.auth_routes import router as auth_router
from app.routes.resume_routes import router as resume_router
from app.routes.resume_ai_routes import router as resume_ai_router
from app.routes.interview_ai_routes import router as interview_ai_router
from app.routes.interview_sessions_routes import (
    router as interview_sessions_router,
)
from app.routes.users import router as users_router
from app.routes.admin_recruiters import router as admin_recruiters_router
from app.routes.admin_activity_routes import router as admin_activity_router
from app.routes.admin_analytics_routes import router as admin_analytics_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create database tables during application startup.
    # For production, use Alembic migrations.
    Base.metadata.create_all(bind=engine)

    yield

    # Application shutdown
    engine.dispose()


app = FastAPI(
    title="SmartHire AI",
    description="AI-Driven Interview Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan,
)


# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        # Local development
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",

        # Vercel production frontend
        "https://smarthire-ai-frontend-orcin.vercel.app",
        "https://smarthire-ai-frontend-2epcxgnbp-15ems.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API Routers
app.include_router(auth_router)
app.include_router(resume_router)
app.include_router(resume_ai_router)
app.include_router(interview_ai_router)
app.include_router(interview_sessions_router)
app.include_router(users_router)
app.include_router(admin_recruiters_router)
app.include_router(admin_activity_router)
app.include_router(admin_analytics_router)


# Root endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to SmartHire AI Backend!",
        "status": "Running Successfully",
    }


# Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "SmartHire AI",
    }


# Database connection check
@app.get("/db-check")
def database_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "message": "PostgreSQL connected successfully!",
            "database": "smarthire_ai",
            "status": "connected",
        }

    except Exception:
        return {
            "message": "Database connection failed",
            "database": "smarthire_ai",
            "status": "disconnected",
        }


# Registered models check
@app.get("/models-check")
def models_check():
    return {
        "tables": list(Base.metadata.tables.keys()),
        "status": "Models registered successfully",
    }
