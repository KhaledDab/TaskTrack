from datetime import datetime

from sqlalchemy import Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime, utcnow
from app.models.enums import Area, Priority, TaskStatus
from app.models.project import Project

DEFAULT_ESTIMATED_MINUTES = 30


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(300))
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    area: Mapped[Area] = mapped_column(Enum(Area, native_enum=False, length=20))
    priority: Mapped[Priority] = mapped_column(
        Enum(Priority, native_enum=False, length=10), default=Priority.medium
    )
    status: Mapped[TaskStatus] = mapped_column(
        Enum(TaskStatus, native_enum=False, length=10), default=TaskStatus.todo, index=True
    )
    due_at: Mapped[datetime | None] = mapped_column(UTCDateTime, default=None, index=True)
    estimated_minutes: Mapped[int] = mapped_column(
        default=DEFAULT_ESTIMATED_MINUTES, server_default=str(DEFAULT_ESTIMATED_MINUTES)
    )
    project_id: Mapped[int | None] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"), default=None, index=True
    )
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, default=None)

    project: Mapped[Project | None] = relationship(back_populates="tasks")
