import logging
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Rental, StockMovement

logger = logging.getLogger("maintenance")


def prune_old_closed_rentals(db: Session, retention_days: int = 180) -> int:
    cutoff_date = (datetime.utcnow() - timedelta(days=retention_days)).date()
    old_closed_rentals = (
        db.query(Rental)
        .filter(
            Rental.rental_status == "Closed",
            Rental.rental_date < cutoff_date,
        )
        .all()
    )
    deleted_count = len(old_closed_rentals)
    for rental in old_closed_rentals:
        db.delete(rental)

    old_cutoff_dt = datetime.utcnow() - timedelta(days=retention_days)
    db.query(StockMovement).filter(StockMovement.created_at < old_cutoff_dt).delete()

    db.commit()
    logger.info(f"Pruned {deleted_count} closed rentals older than {cutoff_date}.")
    return deleted_count


def run_daily_cleanup():
    db = SessionLocal()
    try:
        prune_old_closed_rentals(db, retention_days=180)
    except Exception as exc:
        db.rollback()
        logger.error(f"Scheduled cleanup failed: {exc}")
    finally:
        db.close()
