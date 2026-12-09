import secrets
from datetime import datetime
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.db import utcnow

_bearer = HTTPBearer(auto_error=False)


def get_now() -> datetime:
    """Current time; overridden in tests."""
    return utcnow()


def get_api_token() -> str | None:
    """The configured API token (None disables auth); overridden in tests."""
    return settings.api_token


def require_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    api_token: Annotated[str | None, Depends(get_api_token)],
) -> None:
    """Single-user auth: the request must carry the configured bearer token."""
    if not api_token:
        return
    given = credentials.credentials if credentials else ""
    if not secrets.compare_digest(given.encode(), api_token.encode()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid API token",
            headers={"WWW-Authenticate": "Bearer"},
        )
