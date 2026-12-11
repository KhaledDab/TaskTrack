from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import projects, shifts, tasks
from app.api.deps import require_token
from app.config import check_auth_config, docs_options, settings
from app.errors import (
    AIRefusedError,
    AIUnavailableError,
    InvalidInputError,
    InvalidReferenceError,
    NotFoundError,
)

check_auth_config(settings)

app = FastAPI(title="Task Track", **docs_options(settings))
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(tasks.router, dependencies=[Depends(require_token)])
app.include_router(projects.router, dependencies=[Depends(require_token)])
app.include_router(shifts.router, dependencies=[Depends(require_token)])

ERROR_STATUS: dict[type[Exception], int] = {
    NotFoundError: status.HTTP_404_NOT_FOUND,
    InvalidReferenceError: status.HTTP_422_UNPROCESSABLE_CONTENT,
    InvalidInputError: status.HTTP_422_UNPROCESSABLE_CONTENT,
    AIRefusedError: status.HTTP_422_UNPROCESSABLE_CONTENT,
    AIUnavailableError: status.HTTP_503_SERVICE_UNAVAILABLE,
}


def _error_handler(status_code: int):
    async def handler(request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(status_code=status_code, content={"detail": str(exc)})

    return handler


for error_type, code in ERROR_STATUS.items():
    app.add_exception_handler(error_type, _error_handler(code))


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
