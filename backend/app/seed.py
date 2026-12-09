from sqlalchemy.orm import Session
from app.models import User, Product, StockMovement
from app.auth import get_password_hash

INITIAL_PRODUCTS = [
    ("Sheet 1m × 0.5m", 50),
    ("Sheet 40 Inch", 40),
    ("Sheet 30 Inch", 30),
    ("Span", 50),
    ("Jakcy", 30),
    ("Plain Sheet 2m × 4m", 25),
    ("Scaffold 2.5 Inch", 30),
    ("Scaffold 1.5 Inch", 30),
    ("Skella", 20),
    ("Harbana", 20),
]


def seed_initial_data(db: Session):
    # Single common account for the rental shop
    if db.query(User).count() == 0:
        common_user = User(
            username="shop",
            full_name="Rental Shop",
            hashed_password=get_password_hash("shop123"),
        )
        db.add(common_user)
        db.flush()

    if db.query(Product).count() == 0:
        for idx, (name, qty) in enumerate(INITIAL_PRODUCTS, start=1):
            code = f"PRD-{idx:04d}"
            product = Product(
                product_code=code,
                name=name,
                total_quantity=qty,
                available_quantity=qty,
                description="Initial predefined rental item",
                is_active=True,
            )
            db.add(product)
            db.flush()

            movement = StockMovement(
                product_id=product.id,
                quantity_change=qty,
                movement_type="INITIAL_STOCK",
                reference=code,
                notes="Initial application setup stock",
            )
            db.add(movement)

    db.commit()
