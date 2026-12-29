import hashlib
import logging
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException

from sqlalchemy.orm import Session
from sqlalchemy import func

from database.database import get_db

from database.models import PasswordResetToken, User

from services.auth_service import *
from services.password_reset_service import (
    password_reset_email_is_configured,
    send_password_reset_email,
)

from pydantic import BaseModel

router = APIRouter()
logger = logging.getLogger(__name__)


class RegisterUser(BaseModel):

    username: str

    email: str

    password: str


class LoginUser(BaseModel):

    email: str

    password: str


class ForgotPasswordRequest(BaseModel):

    email: str


class ResetPasswordRequest(BaseModel):

    token: str

    new_password: str


@router.post("/register")
def register(
    data: RegisterUser,
    db: Session = Depends(get_db)
):

    normalized_email = data.email.strip().lower()
    existing = db.query(User).filter(
        func.lower(User.email) == normalized_email
    ).first()

    if existing:

        raise HTTPException(
            status_code=400,
            detail="Email already exists"
        )

    user = User(

        username=data.username,

        email=normalized_email,

        hashed_password=hash_password(
            data.password
        )

    )

    db.add(user)

    db.commit()

    db.refresh(user)

    return {

        "message": "Registration Successful"

    }


@router.post("/login")
def login(
    data: LoginUser,
    db: Session = Depends(get_db)
):

    user = db.query(User).filter(
        func.lower(User.email) == data.email.strip().lower()
    ).first()

    if not user:

        raise HTTPException(
            status_code=401,
            detail="Invalid Credentials"
        )

    if not verify_password(
        data.password,
        user.hashed_password
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid Credentials"
        )

    token = create_access_token(

        {

            "id": user.id,

            "email": user.email

        }

    )

    return {

        "access_token": token,

        "username": user.username,

        "email": user.email

    }


@router.post("/forgot-password")
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    if not password_reset_email_is_configured():
        raise HTTPException(
            status_code=503,
            detail="Password reset email is not configured yet. Please contact support."
        )

    response = {
        "message": "If an account exists for that email, a reset link will be sent."
    }
    user = db.query(User).filter(
        func.lower(User.email) == data.email.strip().lower()
    ).first()
    if not user:
        return response

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    now = datetime.utcnow()

    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None)
    ).update({PasswordResetToken.used_at: now})
    db.add(PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=now + timedelta(minutes=30)
    ))
    db.commit()

    try:
        send_password_reset_email(user.email, raw_token)
    except Exception:
        logger.exception("Password reset email delivery failed")
        return response

    return response


@router.post("/reset-password")
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db)
):
    if len(data.new_password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters.")

    token_hash = hashlib.sha256(data.token.encode("utf-8")).hexdigest()
    now = datetime.utcnow()
    reset_token = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.used_at.is_(None),
        PasswordResetToken.expires_at > now
    ).first()
    if not reset_token:
        raise HTTPException(status_code=400, detail="This reset link is invalid or expired.")

    user = db.query(User).filter(User.id == reset_token.user_id).first()
    if not user:
        raise HTTPException(status_code=400, detail="This reset link is invalid or expired.")

    user.hashed_password = hash_password(data.new_password)
    reset_token.used_at = now
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None)
    ).update({PasswordResetToken.used_at: now})
    db.commit()
    return {"message": "Password updated. You can now log in."}
