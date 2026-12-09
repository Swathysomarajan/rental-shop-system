from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler

from app.database import engine, Base, SessionLocal
from app.seed import seed_initial_data
from app.routers import auth_router, dashboard_router, products_router, rentals_router
from app.services.maintenance_service import run_daily_cleanup

scheduler = BackgroundScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()

    scheduler.add_job(run_daily_cleanup, "cron", hour=2, minute=0, id="daily_cleanup", replace_existing=True)
    scheduler.start()
    try:
        yield
    finally:
        scheduler.shutdown()


app = FastAPI(
    title="Rental Shop Management System API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(dashboard_router.router)
app.include_router(products_router.router)
app.include_router(rentals_router.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
