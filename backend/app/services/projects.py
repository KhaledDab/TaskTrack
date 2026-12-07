from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.errors import NotFoundError
from app.models import Project, Task
from app.models.enums import TaskStatus
from app.schemas.project import ProjectCreate, ProjectOut, ProjectUpdate


def get_project(db: Session, project_id: int) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError("Project", project_id)
    return project


def list_projects(db: Session, include_archived: bool = False) -> list[ProjectOut]:
    open_counts = (
        select(Task.project_id, func.count().label("n"))
        .where(Task.status == TaskStatus.todo)
        .group_by(Task.project_id)
        .subquery()
    )
    query = (
        select(Project, func.coalesce(open_counts.c.n, 0))
        .outerjoin(open_counts, open_counts.c.project_id == Project.id)
        .order_by(Project.name)
    )
    if not include_archived:
        query = query.where(Project.archived.is_(False))
    return [
        ProjectOut.model_validate(project).model_copy(update={"open_task_count": count})
        for project, count in db.execute(query)
    ]


def create_project(db: Session, data: ProjectCreate) -> Project:
    project = Project(**data.model_dump())
    db.add(project)
    db.commit()
    return project


def update_project(db: Session, project_id: int, data: ProjectUpdate) -> Project:
    project = get_project(db, project_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(project, field, value)
    db.commit()
    return project


def delete_project(db: Session, project_id: int) -> None:
    """Deletes the project; its tasks are kept and become unassigned."""
    project = get_project(db, project_id)
    db.execute(update(Task).where(Task.project_id == project_id).values(project_id=None))
    db.delete(project)
    db.commit()
