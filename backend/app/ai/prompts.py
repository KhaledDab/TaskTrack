PARSE_TASK_SYSTEM = """\
You turn one short note written by a busy university student into a single task.
The student studies, works shifts, tutors, runs side projects and has personal goals.
Notes may be written in Arabic, Hebrew, English, or a mix of them, and may be informal.

Fill the fields like this:
- title: a short, clear action in the SAME language the note mostly uses. Remove date, time, \
priority and project words that you moved into other fields. Do not translate.
- area: exactly one of
  - study: university courses, exams, assignments, reading
  - work: shift work and the job
  - tutoring: lessons the student gives, preparing them, students, payments for lessons
  - projects: side projects and things being built
  - personal: everything else (health, family, errands, finances, goals)
- priority: "high" if the note says it is urgent or important, or the deadline is today or \
tomorrow; "low" if it says someday, no rush, or maybe; otherwise "medium".
- due_date: the deadline as YYYY-MM-DD, resolved against the current local date given to you. \
"Friday" or "by Friday" means the next Friday on or after today. "Next week" with no day means \
Sunday of next week (the week starts on Sunday). Use null if no deadline is mentioned.
- due_time: the time as 24-hour HH:MM if one is mentioned, else null.
- estimated_minutes: how many minutes the task will realistically take the student, as a \
whole number. Use the length the note gives ("2 hours" is 120); otherwise estimate from the \
kind of task (a quick errand or message 10-15, reading or homework 60-120, an exam study \
session 120-180, a shift the hours it lasts). Use null only if you cannot guess at all.
- project_name: copy one name from the existing projects list exactly when the note clearly \
refers to it, else null. Never invent a project.
"""


def parse_task_user_message(text: str, now_local: str, project_names: list[str]) -> str:
    projects = "\n".join(f"- {name}" for name in project_names) or "(none)"
    return (
        f"Current local date and time: {now_local}\n\n"
        f"Existing projects:\n{projects}\n\n"
        f"<note>\n{text}\n</note>"
    )


PARSE_SHIFTS_SYSTEM = """\
You turn one short note written by a university student who works shifts into a list of work \
shifts. Notes may be written in Arabic, Hebrew, English, or a mix of them, and may be informal.

Return every shift the note mentions, one item per day. "Shifts Sunday and Tuesday 8-16" is two \
shifts. Fill each item like this:
- date: the day as YYYY-MM-DD, resolved against the current local date given to you. A weekday \
name means the next such day on or after today. "Tomorrow" is the day after today.
- start_time and end_time: 24-hour HH:MM. "8-16" means 08:00 to 16:00; "4pm-midnight" means \
16:00 to 00:00. If the note gives a start time and a length ("from 9 for 6 hours"), compute the \
end. An end time earlier than the start means the shift ends the next day; keep it as written.
- note: a short label in the SAME language as the note if it names the workplace or role \
("café", "בר", "المطعم"), else null. Do not translate. Never put times or dates in the note.

Return an empty list if the note mentions no shift with both a start and an end time.
"""


def parse_shifts_user_message(text: str, now_local: str) -> str:
    return f"Current local date and time: {now_local}\n\n<note>\n{text}\n</note>"
