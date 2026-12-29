import os
import smtplib
from email.message import EmailMessage
from urllib.parse import quote


def password_reset_email_is_configured():
    required = ("SMTP_HOST", "SMTP_FROM_EMAIL", "FRONTEND_URL")
    return all(os.getenv(name, "").strip() for name in required)


def send_password_reset_email(recipient, token):
    host = os.getenv("SMTP_HOST", "").strip()
    sender = os.getenv("SMTP_FROM_EMAIL", "").strip()
    frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
    if not host or not sender or not frontend_url:
        raise RuntimeError("Password reset email settings are incomplete.")

    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "")
    use_tls = os.getenv("SMTP_USE_TLS", "true").lower() in {"1", "true", "yes"}
    reset_url = f"{frontend_url}/reset-password?token={quote(token)}"

    message = EmailMessage()
    message["Subject"] = "Reset your AI Career Coach password"
    message["From"] = sender
    message["To"] = recipient
    message.set_content(
        "We received a request to reset your AI Career Coach password.\n\n"
        f"Use this one-time link within 30 minutes: {reset_url}\n\n"
        "If you did not request this, you can ignore this email."
    )

    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=20) as server:
            if username:
                server.login(username, password)
            server.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=20) as server:
            if use_tls:
                server.starttls()
            if username:
                server.login(username, password)
            server.send_message(message)
