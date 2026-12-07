from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.schemas.project import ProjectCreate, ProjectOut, ProjectUpdate
from app.services import projects

router = APIRouter(prefix="/projects", tags=["projects"])
DB = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[ProjectOut])
def list_projects(db: DB, include_archived: bool = False) -> list[ProjectOut]:
    return projects.list_projects(db, include_archived)


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(data: ProjectCreate, db: DB):
    return projects.create_project(db, data)


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, data: ProjectUpdate, db: DB):
    return projects.update_project(db, project_id, data)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, db: DB) -> None:
    projects.delete_project(db, project_id)
