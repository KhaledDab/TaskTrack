import pytest

from app.errors import NotFoundError
from app.models.enums import Area, TaskStatus
from app.schemas.project import ProjectCreate, ProjectUpdate
from app.schemas.task import TaskCreate, TaskUpdate
from app.services import projects, tasks


def test_list_counts_only_open_tasks_and_hides_archived(db):
    thesis = projects.create_project(db, ProjectCreate(name="Thesis", area=Area.study))
    old = projects.create_project(db, ProjectCreate(name="Old", area=Area.projects))
    projects.update_project(db, old.id, ProjectUpdate(archived=True))

    tasks.create_task(db, TaskCreate(title="a", area=Area.study, project_id=thesis.id))
    b = tasks.create_task(db, TaskCreate(title="b", area=Area.study, project_id=thesis.id))
    tasks.update_task(db, b.id, TaskUpdate(status=TaskStatus.done))

    listed = projects.list_projects(db)
    assert [(p.name, p.open_task_count) for p in listed] == [("Thesis", 1)]
    assert {p.name for p in projects.list_projects(db, include_archived=True)} == {
        "Thesis",
        "Old",
    }


def test_update_project(db):
    project = projects.create_project(db, ProjectCreate(name="Tutor", area=Area.work))
    projects.update_project(db, project.id, ProjectUpdate(name="Tutoring", area=Area.tutoring))
    assert (project.name, project.area) == ("Tutoring", Area.tutoring)


def test_delete_project_keeps_its_tasks_unassigned(db):
    project = projects.create_project(db, ProjectCreate(name="Temp", area=Area.personal))
    task = tasks.create_task(
        db, TaskCreate(title="keep", area=Area.personal, project_id=project.id)
    )
    projects.delete_project(db, project.id)
    db.expire_all()
    assert tasks.get_task(db, task.id).project_id is None
    with pytest.raises(NotFoundError):
        projects.get_project(db, project.id)
