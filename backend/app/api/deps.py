from datetime import datetime

from app.db import utcnow


def get_now() -> datetime:
    """Current time; overridden in tests."""
    return utcnow()
