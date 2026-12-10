"""Sending email over SMTP. Works with Gmail, Mailtrap, Brevo and similar."""

import logging
import smtplib
from email.message import EmailMessage

from app.config import get_settings

logger = logging.getLogger(__name__)


def email_is_configured() -> bool:
    return bool(get_settings().smtp_host)


def send_email(to: str, subject: str, body: str) -> None:
    """Never raises: a mail problem must not undo a registration that already succeeded."""
    settings = get_settings()
    if not email_is_configured():
        logger.warning("SMTP is not configured, so no email was sent to %s: %s", to, subject)
        return
    try:
        message = EmailMessage()
        message["From"] = settings.smtp_from or settings.smtp_user
        message["To"] = to
        message["Subject"] = " ".join(subject.split())  # headers can't contain line breaks
        message.set_content(body)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            smtp.starttls()
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except Exception:
        logger.exception("Could not send email to %s", to)
