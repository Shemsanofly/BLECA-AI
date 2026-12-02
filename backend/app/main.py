from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.api.routes import admin, ai, assessments, course_admin, health, learner, me, programs, tutor

settings = get_settings()
app = FastAPI(title="BLECA AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware, allow_origins=settings.origins,
    allow_methods=["*"], allow_headers=["*"], allow_credentials=True,
)

app.include_router(health.router)
app.include_router(me.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
app.include_router(course_admin.router, prefix="/api/v1")
app.include_router(ai.router, prefix="/api/v1")
app.include_router(assessments.router, prefix="/api/v1")
app.include_router(learner.router, prefix="/api/v1")
app.include_router(tutor.router, prefix="/api/v1")
app.include_router(programs.router, prefix="/api/v1")
app.include_router(programs.public, prefix="/api/v1")
# Next: courses, enrollments, assessments, ai (orchestrator) routers
