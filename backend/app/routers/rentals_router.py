from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, and_, extract
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Rental, RentalItem, Product, Payment, ReturnRecord, StockMovement, User
from app.schemas import (
    RentalCreate, RentalEdit, PaymentCreate, ReturnBatchCreate,
    RentalListOut, RentalDetailOut, RentalItemOut, PaymentOut, ReturnRecordOut
)
from app.auth import get_current_user

router = APIRouter(prefix="/api/rentals", tags=["Rentals"])


def generate_rental_code(db: Session) -> str:
    last_rental = db.query(Rental).order_by(Rental.id.desc()).first()
    next_num = (last_rental.id + 1) if last_rental else 1
    while True:
        code = f"RNT-{next_num:05d}"
        if not db.query(Rental).filter(Rental.rental_code == code).first():
            return code
        next_num += 1


def compute_payment_status(total_amount: Decimal, amount_paid: Decimal) -> str:
    if amount_paid <= Decimal("0.00"):
        return "Pending"
    if amount_paid < total_amount:
        return "Partially Paid"
    return "Fully Paid"


def auto_close_if_completed(rental: Rental):
    total_qty = sum(i.quantity for i in rental.items)
    returned_qty = sum(i.returned_quantity for i in rental.items)
    all_returned = (total_qty > 0 and returned_qty == total_qty)
    if all_returned and rental.balance_amount <= Decimal("0.00") and rental.rental_status == "Active":
        rental.rental_status = "Closed"
        rental.closed_at = datetime.utcnow()


def compute_rental_meta(rental: Rental):
    today = date.today()
    total_qty = sum(i.quantity for i in rental.items)
    returned_qty = sum(i.returned_quantity for i in rental.items)
    all_returned = (total_qty > 0 and returned_qty == total_qty)
    return_status = "Returned" if all_returned else "Not Returned"

    condition_alert = None
    if rental.rental_status == "Active" and not all_returned:
        if rental.expected_return_date < today:
            condition_alert = "Overdue"
        elif rental.expected_return_date == today:
            condition_alert = "Due Today"
        elif (rental.expected_return_date - today).days <= 3:
            condition_alert = "Upcoming Return"

    can_close = (
        rental.rental_status == "Active"
        and all_returned
        and rental.balance_amount <= Decimal("0.00")
    )
    return return_status, condition_alert, can_close


def serialize_rental_list(rental: Rental) -> RentalListOut:
    return_status, condition_alert, _ = compute_rental_meta(rental)
    return RentalListOut(
        id=rental.id,
        rental_code=rental.rental_code,
        customer_name=rental.customer_name,
        phone_number=rental.phone_number,
        rental_date=rental.rental_date,
        expected_return_date=rental.expected_return_date,
        total_amount=rental.total_amount,
        amount_paid=rental.amount_paid,
        balance_amount=rental.balance_amount,
        payment_status=rental.payment_status,
        rental_status=rental.rental_status,
        return_status=return_status,
        condition_alert=condition_alert,
    )


def serialize_rental_detail(rental: Rental) -> RentalDetailOut:
    return_status, condition_alert, can_close = compute_rental_meta(rental)
    items_out = [
        RentalItemOut(
            id=item.id,
            product_id=item.product_id,
            product_code=item.product.product_code,
            product_name=item.product.name,
            quantity=item.quantity,
            returned_quantity=item.returned_quantity,
            outstanding_quantity=item.quantity - item.returned_quantity,
            rental_rate=item.rental_rate,
            item_amount=item.item_amount,
        )
        for item in rental.items
    ]
    returns_out = [
        ReturnRecordOut(
            id=r.id,
            rental_item_id=r.rental_item_id,
            product_name=r.product.name,
            product_code=r.product.product_code,
            quantity_returned=r.quantity_returned,
            notes=r.notes,
            return_date=r.return_date,
        )
        for r in rental.return_records
    ]
    return RentalDetailOut(
        id=rental.id,
        rental_code=rental.rental_code,
        customer_name=rental.customer_name,
        phone_number=rental.phone_number,
        address=rental.address,
        rental_date=rental.rental_date,
        expected_return_date=rental.expected_return_date,
        total_amount=rental.total_amount,
        amount_paid=rental.amount_paid,
        balance_amount=rental.balance_amount,
        payment_status=rental.payment_status,
        rental_status=rental.rental_status,
        return_status=return_status,
        condition_alert=condition_alert,
        closed_at=rental.closed_at,
        can_close=can_close,
        items=items_out,
        payments=[PaymentOut.model_validate(p) for p in rental.payments],
        return_records=returns_out,
    )


@router.get("", response_model=List[RentalListOut])
def list_and_search_rentals(
    q: Optional[str] = None,
    rental_status: Optional[str] = None,
    payment_status: Optional[str] = None,
    rental_date: Optional[date] = None,
    expected_return_date: Optional[date] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    month: Optional[int] = None,
    year: Optional[int] = None,
    overdue_only: bool = False,
    due_today_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Rental).options(joinedload(Rental.items).joinedload(RentalItem.product))

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.outerjoin(Rental.items).outerjoin(RentalItem.product).filter(
            or_(
                Rental.rental_code.ilike(term),
                Rental.customer_name.ilike(term),
                Rental.phone_number.ilike(term),
                Product.name.ilike(term),
                Product.product_code.ilike(term),
            )
        ).distinct()

    if rental_status:
        query = query.filter(Rental.rental_status == rental_status)
    if payment_status:
        query = query.filter(Rental.payment_status == payment_status)
    if rental_date:
        query = query.filter(Rental.rental_date == rental_date)
    if expected_return_date:
        query = query.filter(Rental.expected_return_date == expected_return_date)
    if start_date and end_date:
        query = query.filter(and_(Rental.rental_date >= start_date, Rental.rental_date <= end_date))
    if month:
        query = query.filter(extract("month", Rental.rental_date) == month)
    if year:
        query = query.filter(extract("year", Rental.rental_date) == year)

    rentals = query.order_by(Rental.id.desc()).all()
    results = [serialize_rental_list(r) for r in rentals]

    if overdue_only:
        results = [r for r in results if r.condition_alert == "Overdue"]
    if due_today_only:
        results = [r for r in results if r.condition_alert == "Due Today"]

    return results


@router.post("", response_model=RentalDetailOut)
def create_rental(
    payload: RentalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    requested_by_product = {}
    for item in payload.items:
        requested_by_product[item.product_id] = requested_by_product.get(item.product_id, 0) + item.quantity

    product_ids = sorted(requested_by_product.keys())
    locked_products = (
        db.query(Product)
        .filter(Product.id.in_(product_ids))
        .with_for_update()
        .all()
    )
    product_map = {p.id: p for p in locked_products}

    if len(product_map) != len(product_ids):
        raise HTTPException(status_code=404, detail="One or more selected products do not exist")

    for pid, req_qty in requested_by_product.items():
        prod = product_map[pid]
        if not prod.is_active:
            raise HTTPException(status_code=400, detail=f"Product '{prod.name}' is deactivated")
        if req_qty > prod.available_quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for '{prod.name}'. Available: {prod.available_quantity}, Requested: {req_qty}",
            )

    rental_code = generate_rental_code(db)
    total_amount = Decimal("0.00")
    rental_items_models = []

    for item in payload.items:
        item_amt = (Decimal(item.quantity) * item.rental_rate).quantize(Decimal("0.01"))
        total_amount += item_amt
        rental_items_models.append(
            RentalItem(
                product_id=item.product_id,
                quantity=item.quantity,
                returned_quantity=0,
                rental_rate=item.rental_rate,
                item_amount=item_amt,
            )
        )

    balance_amount = total_amount - payload.advance_amount
    payment_status = compute_payment_status(total_amount, payload.advance_amount)

    rental = Rental(
        rental_code=rental_code,
        customer_name=payload.customer_name.strip(),
        phone_number=payload.phone_number.strip(),
        address=payload.address.strip(),
        rental_date=payload.rental_date,
        expected_return_date=payload.expected_return_date,
        total_amount=total_amount,
        amount_paid=payload.advance_amount,
        balance_amount=balance_amount,
        payment_status=payment_status,
        rental_status="Active",
        created_by=current_user.id,
        items=rental_items_models,
    )
    db.add(rental)
    db.flush()

    for pid, req_qty in requested_by_product.items():
        prod = product_map[pid]
        prod.available_quantity -= req_qty
        db.add(StockMovement(
            product_id=prod.id,
            quantity_change=-req_qty,
            movement_type="RENTAL_OUT",
            reference=rental_code,
            notes=f"Rented to {rental.customer_name}",
            created_by=current_user.id,
        ))

    if payload.advance_amount > Decimal("0.00"):
        db.add(Payment(
            rental_id=rental.id,
            amount=payload.advance_amount,
            notes=payload.payment_notes or "Initial advance payment",
            recorded_by=current_user.id,
        ))

    db.commit()
    db.refresh(rental)
    return get_rental_detail(rental.id, db, current_user)


@router.get("/{rental_id}", response_model=RentalDetailOut)
def get_rental_detail(
    rental_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = (
        db.query(Rental)
        .options(
            joinedload(Rental.items).joinedload(RentalItem.product),
            joinedload(Rental.payments),
            joinedload(Rental.return_records).joinedload(ReturnRecord.product),
        )
        .filter(Rental.id == rental_id)
        .first()
    )
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    return serialize_rental_detail(rental)


@router.put("/{rental_id}", response_model=RentalDetailOut)
def edit_active_rental(
    rental_id: int,
    payload: RentalEdit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        raise HTTPException(status_code=400, detail="Closed rentals cannot be edited")

    existing_by_prod = {}
    for old_item in rental.items:
        if old_item.product_id not in existing_by_prod:
            existing_by_prod[old_item.product_id] = {"qty": 0, "returned": 0}
        existing_by_prod[old_item.product_id]["qty"] += old_item.quantity
        existing_by_prod[old_item.product_id]["returned"] += old_item.returned_quantity

    new_by_prod = {}
    for new_item in payload.items:
        new_by_prod[new_item.product_id] = new_by_prod.get(new_item.product_id, 0) + new_item.quantity

    for pid, old_info in existing_by_prod.items():
        new_qty = new_by_prod.get(pid, 0)
        if new_qty < old_info["returned"]:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot reduce product quantity below already returned quantity ({old_info['returned']})",
            )

    all_product_ids = sorted(set(existing_by_prod.keys()) | set(new_by_prod.keys()))
    locked_products = db.query(Product).filter(Product.id.in_(all_product_ids)).with_for_update().all()
    product_map = {p.id: p for p in locked_products}

    for pid in all_product_ids:
        prod = product_map.get(pid)
        if not prod:
            raise HTTPException(status_code=404, detail="Product not found")
        old_qty = existing_by_prod.get(pid, {}).get("qty", 0)
        new_qty = new_by_prod.get(pid, 0)
        delta = new_qty - old_qty
        if delta > 0:
            if not prod.is_active:
                raise HTTPException(status_code=400, detail=f"Product '{prod.name}' is deactivated")
            if delta > prod.available_quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for '{prod.name}'. Available: {prod.available_quantity}, Additional needed: {delta}",
                )

    for pid in all_product_ids:
        prod = product_map[pid]
        old_qty = existing_by_prod.get(pid, {}).get("qty", 0)
        new_qty = new_by_prod.get(pid, 0)
        delta = new_qty - old_qty
        if delta != 0:
            prod.available_quantity -= delta
            db.add(StockMovement(
                product_id=prod.id,
                quantity_change=-delta,
                movement_type="RENTAL_EDIT",
                reference=rental.rental_code,
                notes=f"Rental edited (qty changed from {old_qty} to {new_qty})",
                created_by=current_user.id,
            ))

    remaining_returned_credit = {pid: info["returned"] for pid, info in existing_by_prod.items()}
    db.query(RentalItem).filter(RentalItem.rental_id == rental.id).delete()
    db.flush()

    new_total = Decimal("0.00")
    for item in payload.items:
        item_amt = (Decimal(item.quantity) * item.rental_rate).quantize(Decimal("0.01"))
        new_total += item_amt
        credit = min(item.quantity, remaining_returned_credit.get(item.product_id, 0))
        remaining_returned_credit[item.product_id] = max(0, remaining_returned_credit.get(item.product_id, 0) - credit)
        db.add(RentalItem(
            rental_id=rental.id,
            product_id=item.product_id,
            quantity=item.quantity,
            returned_quantity=credit,
            rental_rate=item.rental_rate,
            item_amount=item_amt,
        ))

    final_total = payload.total_amount if payload.total_amount is not None else new_total
    final_paid = payload.amount_paid if payload.amount_paid is not None else rental.amount_paid

    if payload.amount_paid is not None and payload.amount_paid != rental.amount_paid:
        diff = payload.amount_paid - rental.amount_paid
        if diff > Decimal("0.00"):
            db.add(Payment(
                rental_id=rental.id,
                amount=diff,
                notes="Updated during rental edit",
                recorded_by=current_user.id,
            ))

    rental.customer_name = payload.customer_name.strip()
    rental.phone_number = payload.phone_number.strip()
    rental.address = payload.address.strip()
    rental.rental_date = payload.rental_date
    rental.expected_return_date = payload.expected_return_date
    rental.total_amount = final_total
    rental.amount_paid = final_paid
    rental.balance_amount = final_total - final_paid
    rental.payment_status = compute_payment_status(final_total, final_paid)

    db.flush()
    auto_close_if_completed(rental)
    db.commit()
    return get_rental_detail(rental.id, db, current_user)


@router.post("/{rental_id}/payments", response_model=RentalDetailOut)
def record_additional_payment(
    rental_id: int,
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        raise HTTPException(status_code=400, detail="Cannot add payments to a closed rental")

    db.add(Payment(
        rental_id=rental.id,
        amount=payload.amount,
        notes=payload.notes,
        recorded_by=current_user.id,
    ))

    rental.amount_paid += payload.amount
    rental.balance_amount = rental.total_amount - rental.amount_paid
    rental.payment_status = compute_payment_status(rental.total_amount, rental.amount_paid)

    db.flush()
    auto_close_if_completed(rental)
    db.commit()
    return get_rental_detail(rental.id, db, current_user)


@router.post("/{rental_id}/returns", response_model=RentalDetailOut)
def record_product_returns(
    rental_id: int,
    payload: ReturnBatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        raise HTTPException(status_code=400, detail="Cannot record returns on a closed rental")

    item_map = {item.id: item for item in rental.items}
    product_ids = sorted({item_map[entry.rental_item_id].product_id for entry in payload.returns if entry.rental_item_id in item_map})
    locked_products = db.query(Product).filter(Product.id.in_(product_ids)).with_for_update().all()
    product_map = {p.id: p for p in locked_products}

    for entry in payload.returns:
        r_item = item_map.get(entry.rental_item_id)
        if not r_item:
            raise HTTPException(status_code=404, detail=f"Rental item {entry.rental_item_id} not found")
        outstanding = r_item.quantity - r_item.returned_quantity
        if entry.quantity_returned > outstanding:
            raise HTTPException(
                status_code=400,
                detail=f"Returned quantity ({entry.quantity_returned}) exceeds outstanding quantity ({outstanding})",
            )

        r_item.returned_quantity += entry.quantity_returned
        prod = product_map[r_item.product_id]
        prod.available_quantity += entry.quantity_returned

        db.add(ReturnRecord(
            rental_id=rental.id,
            rental_item_id=r_item.id,
            product_id=prod.id,
            quantity_returned=entry.quantity_returned,
            notes=entry.notes,
            recorded_by=current_user.id,
        ))
        db.add(StockMovement(
            product_id=prod.id,
            quantity_change=entry.quantity_returned,
            movement_type="PRODUCT_RETURN",
            reference=rental.rental_code,
            notes=entry.notes or f"Returned from {rental.customer_name}",
            created_by=current_user.id,
        ))

    db.flush()
    auto_close_if_completed(rental)
    db.commit()
    return get_rental_detail(rental.id, db, current_user)


@router.post("/{rental_id}/complete-return", response_model=RentalDetailOut)
def complete_full_return(
    rental_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        raise HTTPException(status_code=400, detail="Rental is already closed")

    product_ids = sorted({item.product_id for item in rental.items})
    locked_products = db.query(Product).filter(Product.id.in_(product_ids)).with_for_update().all()
    product_map = {p.id: p for p in locked_products}

    any_returned = False
    for r_item in rental.items:
        outstanding = r_item.quantity - r_item.returned_quantity
        if outstanding > 0:
            any_returned = True
            r_item.returned_quantity = r_item.quantity
            prod = product_map[r_item.product_id]
            prod.available_quantity += outstanding

            db.add(ReturnRecord(
                rental_id=rental.id,
                rental_item_id=r_item.id,
                product_id=prod.id,
                quantity_returned=outstanding,
                notes="Return Completed",
                recorded_by=current_user.id,
            ))
            db.add(StockMovement(
                product_id=prod.id,
                quantity_change=outstanding,
                movement_type="PRODUCT_RETURN",
                reference=rental.rental_code,
                notes=f"Full return completed from {rental.customer_name}",
                created_by=current_user.id,
            ))

    if not any_returned:
        raise HTTPException(status_code=400, detail="All items are already returned")

    db.flush()
    auto_close_if_completed(rental)
    db.commit()
    return get_rental_detail(rental.id, db, current_user)


@router.post("/{rental_id}/complete-payment", response_model=RentalDetailOut)
def complete_full_payment(
    rental_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        raise HTTPException(status_code=400, detail="Rental is already closed")

    if rental.balance_amount <= Decimal("0.00"):
        raise HTTPException(status_code=400, detail="Payment is already completed")

    remaining = rental.balance_amount
    db.add(Payment(
        rental_id=rental.id,
        amount=remaining,
        notes="Payment Completed",
        recorded_by=current_user.id,
    ))

    rental.amount_paid += remaining
    rental.balance_amount = Decimal("0.00")
    rental.payment_status = "Fully Paid"

    db.flush()
    auto_close_if_completed(rental)
    db.commit()
    return get_rental_detail(rental.id, db, current_user)


@router.post("/{rental_id}/close", response_model=RentalDetailOut)
def close_rental(
    rental_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        raise HTTPException(status_code=400, detail="Rental is already closed")

    unreturned = sum(i.quantity - i.returned_quantity for i in rental.items)
    if unreturned > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot close rental: {unreturned} product unit(s) still unreturned.",
        )

    if rental.balance_amount > Decimal("0.00"):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot close rental: Balance of {rental.balance_amount} is still unpaid.",
        )

    rental.rental_status = "Closed"
    rental.closed_at = datetime.utcnow()
    db.commit()
    return get_rental_detail(rental.id, db, current_user)


@router.post("/{rental_id}/quick-close", response_model=RentalDetailOut)
def quick_close_rental(
    rental_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rental = db.query(Rental).filter(Rental.id == rental_id).with_for_update().first()
    if not rental:
        raise HTTPException(status_code=404, detail="Rental record not found")
    if rental.rental_status == "Closed":
        return get_rental_detail(rental.id, db, current_user)

    product_ids = sorted({item.product_id for item in rental.items})
    locked_products = db.query(Product).filter(Product.id.in_(product_ids)).with_for_update().all()
    product_map = {p.id: p for p in locked_products}

    for r_item in rental.items:
        outstanding = r_item.quantity - r_item.returned_quantity
        if outstanding > 0:
            r_item.returned_quantity = r_item.quantity
            prod = product_map[r_item.product_id]
            prod.available_quantity += outstanding
            db.add(ReturnRecord(
                rental_id=rental.id,
                rental_item_id=r_item.id,
                product_id=prod.id,
                quantity_returned=outstanding,
                notes="Returned on rental close",
                recorded_by=current_user.id,
            ))
            db.add(StockMovement(
                product_id=prod.id,
                quantity_change=outstanding,
                movement_type="PRODUCT_RETURN",
                reference=rental.rental_code,
                notes=f"Returned on close from {rental.customer_name}",
                created_by=current_user.id,
            ))

    if rental.balance_amount > Decimal("0.00"):
        remaining = rental.balance_amount
        db.add(Payment(
            rental_id=rental.id,
            amount=remaining,
            notes="Settled on rental close",
            recorded_by=current_user.id,
        ))
        rental.amount_paid += remaining
        rental.balance_amount = Decimal("0.00")
        rental.payment_status = "Fully Paid"

    rental.rental_status = "Closed"
    rental.closed_at = datetime.utcnow()
    db.commit()
    return get_rental_detail(rental.id, db, current_user)
