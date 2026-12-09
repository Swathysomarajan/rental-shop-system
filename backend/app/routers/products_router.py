from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Product, RentalItem, StockMovement, User
from app.schemas import (
    ProductCreate, ProductUpdate, ProductOut, ProductDetailOut,
    StockMovementOut, ProductRentalHistoryItem
)
from app.auth import get_current_user

router = APIRouter(prefix="/api/products", tags=["Products"])


def generate_product_code(db: Session) -> str:
    last_product = db.query(Product).order_by(Product.id.desc()).first()
    next_num = (last_product.id + 1) if last_product else 1
    while True:
        code = f"PRD-{next_num:04d}"
        if not db.query(Product).filter(Product.product_code == code).first():
            return code
        next_num += 1


def serialize_product(product: Product, db: Session) -> ProductOut:
    has_rentals = db.query(RentalItem.id).filter(RentalItem.product_id == product.id).first() is not None
    return ProductOut(
        id=product.id,
        product_code=product.product_code,
        name=product.name,
        total_quantity=product.total_quantity,
        available_quantity=product.available_quantity,
        rented_quantity=product.total_quantity - product.available_quantity,
        description=product.description,
        is_active=product.is_active,
        has_rentals=has_rentals,
    )


@router.get("", response_model=List[ProductOut])
def list_products(
    search: Optional[str] = None,
    active_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Product)
    if active_only:
        query = query.filter(Product.is_active == True)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(or_(Product.name.ilike(term), Product.product_code.ilike(term)))
    products = query.order_by(Product.id.asc()).all()
    return [serialize_product(p, db) for p in products]


@router.post("", response_model=ProductOut)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    avail = payload.available_quantity if payload.available_quantity is not None else payload.total_quantity
    if avail > payload.total_quantity:
        raise HTTPException(status_code=400, detail="Available quantity cannot exceed total quantity")

    code = generate_product_code(db)
    product = Product(
        product_code=code,
        name=payload.name.strip(),
        total_quantity=payload.total_quantity,
        available_quantity=avail,
        description=payload.description,
        is_active=True,
    )
    db.add(product)
    db.flush()

    if payload.total_quantity > 0:
        db.add(StockMovement(
            product_id=product.id,
            quantity_change=payload.total_quantity,
            movement_type="INITIAL_STOCK",
            reference=code,
            notes="Initial stock added on product creation",
            created_by=current_user.id,
        ))

    db.commit()
    db.refresh(product)
    return serialize_product(product, db)


@router.get("/{product_id}", response_model=ProductDetailOut)
def get_product_detail(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    base = serialize_product(product, db)
    rental_items = (
        db.query(RentalItem)
        .filter(RentalItem.product_id == product.id)
        .order_by(RentalItem.id.desc())
        .all()
    )
    history = [
        ProductRentalHistoryItem(
            rental_id=ri.rental.id,
            rental_code=ri.rental.rental_code,
            customer_name=ri.rental.customer_name,
            phone_number=ri.rental.phone_number,
            rental_date=ri.rental.rental_date,
            expected_return_date=ri.rental.expected_return_date,
            quantity=ri.quantity,
            returned_quantity=ri.returned_quantity,
            rental_rate=ri.rental_rate,
            rental_status=ri.rental.rental_status,
        )
        for ri in rental_items
    ]

    return ProductDetailOut(
        **base.model_dump(),
        stock_movements=[StockMovementOut.model_validate(m) for m in product.stock_movements],
        rental_history=history,
    )


@router.put("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = db.query(Product).filter(Product.id == product_id).with_for_update().first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if payload.name is not None:
        product.name = payload.name.strip()
    if payload.description is not None:
        product.description = payload.description
    if payload.is_active is not None:
        product.is_active = payload.is_active

    if payload.stock_adjustment is not None and payload.stock_adjustment != 0:
        new_total = product.total_quantity + payload.stock_adjustment
        new_avail = product.available_quantity + payload.stock_adjustment
        if new_total < 0 or new_avail < 0:
            raise HTTPException(
                status_code=400,
                detail="Stock reduction exceeds currently available unrented stock",
            )
        product.total_quantity = new_total
        product.available_quantity = new_avail
        db.add(StockMovement(
            product_id=product.id,
            quantity_change=payload.stock_adjustment,
            movement_type="MANUAL_ADJUSTMENT",
            reference=product.product_code,
            notes=payload.adjustment_notes or "Manual stock adjustment",
            created_by=current_user.id,
        ))

    db.commit()
    db.refresh(product)
    return serialize_product(product, db)


@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    used_in_rental = db.query(RentalItem.id).filter(RentalItem.product_id == product.id).first()
    if used_in_rental:
        raise HTTPException(
            status_code=400,
            detail="Products associated with rental records cannot be permanently deleted. Deactivate it instead.",
        )

    db.query(StockMovement).filter(StockMovement.product_id == product.id).delete()
    db.delete(product)
    db.commit()
    return {"message": "Product deleted successfully"}
