import re
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator, model_validator


# --- Auth ---
class Token(BaseModel):
    access_token: str
    token_type: str
    user: "UserOut"


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=100)
    full_name: str = Field(..., min_length=2, max_length=150)
    password: str = Field(..., min_length=4)


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    is_active: bool

    class Config:
        from_attributes = True


# --- Products ---
class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    total_quantity: int = Field(..., ge=0)
    available_quantity: Optional[int] = Field(None, ge=0)
    description: Optional[str] = None


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = None
    is_active: Optional[bool] = None
    stock_adjustment: Optional[int] = None
    adjustment_notes: Optional[str] = None


class StockMovementOut(BaseModel):
    id: int
    quantity_change: int
    movement_type: str
    reference: Optional[str]
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class ProductRentalHistoryItem(BaseModel):
    rental_id: int
    rental_code: str
    customer_name: str
    phone_number: str
    rental_date: date
    expected_return_date: date
    quantity: int
    returned_quantity: int
    rental_rate: Decimal
    rental_status: str


class ProductOut(BaseModel):
    id: int
    product_code: str
    name: str
    total_quantity: int
    available_quantity: int
    rented_quantity: int
    description: Optional[str]
    is_active: bool
    has_rentals: bool

    class Config:
        from_attributes = True


class ProductDetailOut(ProductOut):
    stock_movements: List[StockMovementOut] = []
    rental_history: List[ProductRentalHistoryItem] = []


# --- Rentals ---
class RentalItemInput(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    rental_rate: Decimal = Field(..., ge=0)


class RentalCreate(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=150)
    phone_number: str = Field(..., min_length=1, max_length=30)
    address: str = Field(..., min_length=1)
    rental_date: date
    expected_return_date: date
    items: List[RentalItemInput] = Field(..., min_length=1)
    advance_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    payment_notes: Optional[str] = None

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if digits.startswith("91") and len(digits) == 12:
            digits = digits[2:]
        if not re.fullmatch(r"[6-9]\d{9}", digits):
            raise ValueError("Enter a valid 10-digit mobile number")
        return digits

    @model_validator(mode="after")
    def validate_dates(self):
        if self.expected_return_date < self.rental_date:
            raise ValueError("Expected return date cannot be earlier than rental date.")
        return self


class RentalEdit(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=150)
    phone_number: str = Field(..., min_length=1, max_length=30)
    address: str = Field(..., min_length=1)
    rental_date: date
    expected_return_date: date
    items: List[RentalItemInput] = Field(..., min_length=1)
    total_amount: Optional[Decimal] = Field(None, ge=0)
    amount_paid: Optional[Decimal] = Field(None, ge=0)

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v)
        if digits.startswith("91") and len(digits) == 12:
            digits = digits[2:]
        if not re.fullmatch(r"[6-9]\d{9}", digits):
            raise ValueError("Enter a valid 10-digit mobile number")
        return digits

    @model_validator(mode="after")
    def validate_dates(self):
        if self.expected_return_date < self.rental_date:
            raise ValueError("Expected return date cannot be earlier than rental date.")
        return self


class PaymentCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    notes: Optional[str] = None


class ReturnItemEntry(BaseModel):
    rental_item_id: int
    quantity_returned: int = Field(..., gt=0)
    notes: Optional[str] = None


class ReturnBatchCreate(BaseModel):
    returns: List[ReturnItemEntry] = Field(..., min_length=1)


class RentalItemOut(BaseModel):
    id: int
    product_id: int
    product_code: str
    product_name: str
    quantity: int
    returned_quantity: int
    outstanding_quantity: int
    rental_rate: Decimal
    item_amount: Decimal


class PaymentOut(BaseModel):
    id: int
    amount: Decimal
    notes: Optional[str]
    payment_date: datetime

    class Config:
        from_attributes = True


class ReturnRecordOut(BaseModel):
    id: int
    rental_item_id: int
    product_name: str
    product_code: str
    quantity_returned: int
    notes: Optional[str]
    return_date: datetime


class RentalListOut(BaseModel):
    id: int
    rental_code: str
    customer_name: str
    phone_number: str
    rental_date: date
    expected_return_date: date
    total_amount: Decimal
    amount_paid: Decimal
    balance_amount: Decimal
    payment_status: str
    rental_status: str
    return_status: str
    condition_alert: Optional[str]


class RentalDetailOut(RentalListOut):
    address: str
    closed_at: Optional[datetime]
    can_close: bool
    items: List[RentalItemOut]
    payments: List[PaymentOut]
    return_records: List[ReturnRecordOut]


# --- Dashboard ---
class DashboardSummary(BaseModel):
    total_products: int
    total_stock_quantity: int
    available_quantity: int
    currently_rented_quantity: int
    total_active_rentals: int
    todays_rentals: int
    rentals_due_today: int
    upcoming_returns: int
    overdue_rentals: int
    pending_payments: int
    due_today_list: List[RentalListOut]
    upcoming_returns_list: List[RentalListOut]
    overdue_list: List[RentalListOut]
    pending_payments_list: List[RentalListOut]
