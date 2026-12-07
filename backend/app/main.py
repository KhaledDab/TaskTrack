from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import projects, tasks
from app.config import settings
from app.errors import AIRefusedError, AIUnavailableError, InvalidReferenceError, NotFoundError

app = FastAPI(title="Task Track")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(tasks.router)
app.include_router(projects.router)

ERROR_STATUS: dict[type[Exception], int] = {
    NotFoundError: status.HTTP_404_NOT_FOUND,
    InvalidReferenceError: status.HTTP_422_UNPROCESSABLE_CONTENT,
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
