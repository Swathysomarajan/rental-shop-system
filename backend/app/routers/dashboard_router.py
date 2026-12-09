from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Product, Rental, RentalItem, User
from app.schemas import DashboardSummary
from app.routers.rentals_router import serialize_rental_list
from app.auth import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardSummary)
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()

    total_products = db.query(func.count(Product.id)).scalar() or 0
    total_stock = db.query(func.coalesce(func.sum(Product.total_quantity), 0)).scalar() or 0
    available_stock = db.query(func.coalesce(func.sum(Product.available_quantity), 0)).scalar() or 0
    currently_rented = total_stock - available_stock

    active_rentals = (
        db.query(Rental)
        .options(joinedload(Rental.items).joinedload(RentalItem.product))
        .filter(Rental.rental_status == "Active")
        .order_by(Rental.expected_return_date.asc())
        .all()
    )

    todays_rentals_count = db.query(func.count(Rental.id)).filter(Rental.rental_date == today).scalar() or 0

    due_today_list = []
    upcoming_returns_list = []
    overdue_list = []
    pending_payments_list = []

    for r in active_rentals:
        serialized = serialize_rental_list(r)
        if serialized.condition_alert == "Due Today":
            due_today_list.append(serialized)
        elif serialized.condition_alert == "Upcoming Return":
            upcoming_returns_list.append(serialized)
        elif serialized.condition_alert == "Overdue":
            overdue_list.append(serialized)

        if r.balance_amount > Decimal("0.00"):
            pending_payments_list.append(serialized)

    return DashboardSummary(
        total_products=total_products,
        total_stock_quantity=total_stock,
        available_quantity=available_stock,
        currently_rented_quantity=currently_rented,
        total_active_rentals=len(active_rentals),
        todays_rentals=todays_rentals_count,
        rentals_due_today=len(due_today_list),
        upcoming_returns=len(upcoming_returns_list),
        overdue_rentals=len(overdue_list),
        pending_payments=len(pending_payments_list),
        due_today_list=due_today_list,
        upcoming_returns_list=upcoming_returns_list,
        overdue_list=overdue_list,
        pending_payments_list=pending_payments_list,
    )
