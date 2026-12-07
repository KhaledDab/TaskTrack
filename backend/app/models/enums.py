from enum import StrEnum


class Area(StrEnum):
    study = "study"
    work = "work"
    tutoring = "tutoring"
    projects = "projects"
    personal = "personal"


class Priority(StrEnum):
    low = "low"
    medium = "medium"
    high = "high"


class TaskStatus(StrEnum):
    todo = "todo"
    done = "done"
