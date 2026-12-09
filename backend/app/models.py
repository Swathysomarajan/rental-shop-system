from datetime import datetime, date
from decimal import Decimal
from sqlalchemy import (
    Column, Integer, String, Text, Boolean, Date, DateTime,
    Numeric, ForeignKey, CheckConstraint
)
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    full_name = Column(String(150), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    product_code = Column(String(30), unique=True, nullable=False, index=True)
    name = Column(String(150), nullable=False, index=True)
    total_quantity = Column(Integer, nullable=False, default=0)
    available_quantity = Column(Integer, nullable=False, default=0)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("total_quantity >= 0", name="ck_product_total_qty_non_neg"),
        CheckConstraint("available_quantity >= 0", name="ck_product_avail_qty_non_neg"),
        CheckConstraint("available_quantity <= total_quantity", name="ck_product_avail_lte_total"),
    )

    rental_items = relationship("RentalItem", back_populates="product")
    stock_movements = relationship("StockMovement", back_populates="product", order_by="desc(StockMovement.created_at)")


class Rental(Base):
    __tablename__ = "rentals"

    id = Column(Integer, primary_key=True, index=True)
    rental_code = Column(String(30), unique=True, nullable=False, index=True)  # Unique Rental ID
    customer_name = Column(String(150), nullable=False, index=True)
    phone_number = Column(String(30), nullable=False, index=True)
    address = Column(Text, nullable=False)
    rental_date = Column(Date, nullable=False, index=True)
    expected_return_date = Column(Date, nullable=False, index=True)
    total_amount = Column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    amount_paid = Column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    balance_amount = Column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    payment_status = Column(String(20), nullable=False, default="Pending")  # Pending, Partially Paid, Fully Paid
    rental_status = Column(String(20), nullable=False, default="Active")    # Active, Closed
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    closed_at = Column(DateTime, nullable=True)

    __table_args__ = (
        CheckConstraint("expected_return_date >= rental_date", name="ck_rental_dates_valid"),
        CheckConstraint("total_amount >= 0", name="ck_rental_total_non_neg"),
        CheckConstraint("amount_paid >= 0", name="ck_rental_paid_non_neg"),
    )

    items = relationship("RentalItem", back_populates="rental", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="rental", cascade="all, delete-orphan", order_by="desc(Payment.payment_date)")
    return_records = relationship("ReturnRecord", back_populates="rental", cascade="all, delete-orphan", order_by="desc(ReturnRecord.return_date)")


class RentalItem(Base):
    __tablename__ = "rental_items"

    id = Column(Integer, primary_key=True, index=True)
    rental_id = Column(Integer, ForeignKey("rentals.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    returned_quantity = Column(Integer, nullable=False, default=0)
    rental_rate = Column(Numeric(12, 2), nullable=False)
    item_amount = Column(Numeric(12, 2), nullable=False)

    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_rental_item_qty_pos"),
        CheckConstraint("returned_quantity >= 0", name="ck_rental_item_ret_non_neg"),
        CheckConstraint("returned_quantity <= quantity", name="ck_rental_item_ret_lte_qty"),
        CheckConstraint("rental_rate >= 0", name="ck_rental_item_rate_non_neg"),
    )

    rental = relationship("Rental", back_populates="items")
    product = relationship("Product", back_populates="rental_items")
    return_records = relationship("ReturnRecord", back_populates="rental_item")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    rental_id = Column(Integer, ForeignKey("rentals.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    notes = Column(Text, nullable=True)
    payment_date = Column(DateTime, default=datetime.utcnow, nullable=False)
    recorded_by = Column(Integer, ForeignKey("users.id"), nullable=False)

    __table_args__ = (
        CheckConstraint("amount >= 0", name="ck_payment_amount_non_neg"),
    )

    rental = relationship("Rental", back_populates="payments")


class ReturnRecord(Base):
    __tablename__ = "return_records"

    id = Column(Integer, primary_key=True, index=True)
    rental_id = Column(Integer, ForeignKey("rentals.id", ondelete="CASCADE"), nullable=False)
    rental_item_id = Column(Integer, ForeignKey("rental_items.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity_returned = Column(Integer, nullable=False)
    notes = Column(Text, nullable=True)
    return_date = Column(DateTime, default=datetime.utcnow, nullable=False)
    recorded_by = Column(Integer, ForeignKey("users.id"), nullable=False)

    __table_args__ = (
        CheckConstraint("quantity_returned > 0", name="ck_return_qty_pos"),
    )

    rental = relationship("Rental", back_populates="return_records")
    rental_item = relationship("RentalItem", back_populates="return_records")
    product = relationship("Product")


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    quantity_change = Column(Integer, nullable=False)  # Positive for additions/returns, Negative for rentals/deductions
    movement_type = Column(String(40), nullable=False)  # INITIAL_STOCK, RENTAL_OUT, PRODUCT_RETURN, MANUAL_ADJUSTMENT, RENTAL_EDIT
    reference = Column(String(100), nullable=True)      # Rental ID or note
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    product = relationship("Product", back_populates="stock_movements")
