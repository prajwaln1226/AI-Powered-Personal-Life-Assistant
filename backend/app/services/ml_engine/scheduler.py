
"""
Priority-Based Daily Task Scheduler

This module generates a daily schedule using:
1. Task priority
2. Task duration
3. Available time windows
4. Fixed commitments
"""

from datetime import datetime


def _to_minutes(time_string: str) -> int:
    """Convert HH:MM time into minutes from midnight."""

    if not isinstance(time_string, str):
        raise ValueError("Time must be a string in HH:MM format.")

    try:
        parsed_time = datetime.strptime(time_string, "%H:%M")
    except ValueError:
        raise ValueError("Invalid time. Use HH:MM format.")

    if parsed_time.strftime("%H:%M") != time_string:
        raise ValueError("Invalid time. Use HH:MM format.")

    return parsed_time.hour * 60 + parsed_time.minute


def _to_time_string(minutes: int) -> str:
    """Convert minutes from midnight into HH:MM format."""

    hours = minutes // 60
    remaining_minutes = minutes % 60

    return f"{hours:02d}:{remaining_minutes:02d}"


def _validate_tasks(tasks: list[dict]) -> None:
    """Validate task data before scheduling."""

    if not isinstance(tasks, list):
        raise ValueError("Tasks must be provided as a list.")

    seen_ids = set()

    for task in tasks:
        if not isinstance(task, dict):
            raise ValueError("Each task must be a dictionary.")

        required_fields = [
            "task_id",
            "title",
            "category",
            "duration_minutes",
            "priority"
        ]

        for field in required_fields:
            if field not in task:
                raise ValueError(f"Missing task field: {field}")

        task_id = task["task_id"]

        if not isinstance(task_id, str) or not task_id.strip():
            raise ValueError("Task ID must be a non-empty string.")

        if task_id in seen_ids:
            raise ValueError(f"Duplicate task ID: {task_id}")

        seen_ids.add(task_id)

        if not isinstance(task["title"], str) or not task["title"].strip():
            raise ValueError(f"Invalid title for task: {task_id}")

        duration = task["duration_minutes"]
        priority = task["priority"]

        if type(duration) is not int or duration <= 0:
            raise ValueError(f"Invalid duration for task: {task_id}")

        if type(priority) is not int or not 1 <= priority <= 5:
            raise ValueError(f"Invalid priority for task: {task_id}")


def _validate_availability(availability: dict) -> None:
    """Validate available windows and fixed commitments."""

    if not isinstance(availability, dict):
        raise ValueError("Availability must be a dictionary.")

    required_fields = [
        "date",
        "timezone",
        "available_windows",
        "fixed_commitments"
    ]

    for field in required_fields:
        if field not in availability:
            raise ValueError(f"Missing availability field: {field}")

    try:
        parsed_date = datetime.strptime(
            availability["date"], "%Y-%m-%d"
        )

        if parsed_date.strftime("%Y-%m-%d") != availability["date"]:
            raise ValueError

    except (TypeError, ValueError):
        raise ValueError("Date must use YYYY-MM-DD format.")

    if (
        not isinstance(availability["timezone"], str)
        or not availability["timezone"].strip()
    ):
        raise ValueError("Timezone must be a non-empty string.")

    windows = availability["available_windows"]
    commitments = availability["fixed_commitments"]

    if not isinstance(windows, list):
        raise ValueError("Available windows must be a list.")

    if not isinstance(commitments, list):
        raise ValueError("Fixed commitments must be a list.")

    parsed_windows = []

    for window in windows:
        if (
            not isinstance(window, dict)
            or "start" not in window
            or "end" not in window
        ):
            raise ValueError(
                "Each available window must contain start and end."
            )

        start = _to_minutes(window["start"])
        end = _to_minutes(window["end"])

        if start >= end:
            raise ValueError(
                "Available window start must be before end."
            )

        parsed_windows.append((start, end))

    # Reject overlapping available windows.
    parsed_windows.sort()

    for index in range(1, len(parsed_windows)):
        previous_end = parsed_windows[index - 1][1]
        current_start = parsed_windows[index][0]

        if current_start < previous_end:
            raise ValueError(
                "Available time windows must not overlap."
            )

    for commitment in commitments:
        if (
            not isinstance(commitment, dict)
            or "start" not in commitment
            or "end" not in commitment
        ):
            raise ValueError(
                "Each fixed commitment must contain start and end."
            )

        start = _to_minutes(commitment["start"])
        end = _to_minutes(commitment["end"])

        if start >= end:
            raise ValueError(
                "Commitment start must be before end."
            )


def _subtract_commitments(
    available_windows: list[dict],
    fixed_commitments: list[dict]
) -> list[tuple[int, int]]:
    """Remove fixed commitments from available time windows."""

    free_slots = []

    for window in available_windows:

        window_start = _to_minutes(window["start"])
        window_end = _to_minutes(window["end"])

        slots = [(window_start, window_end)]

        for commitment in fixed_commitments:

            commitment_start = _to_minutes(commitment["start"])
            commitment_end = _to_minutes(commitment["end"])

            updated_slots = []

            for slot_start, slot_end in slots:

                if (
                    commitment_end <= slot_start
                    or commitment_start >= slot_end
                ):
                    updated_slots.append((slot_start, slot_end))

                else:
                    if slot_start < commitment_start:
                        updated_slots.append(
                            (slot_start, commitment_start)
                        )

                    if commitment_end < slot_end:
                        updated_slots.append(
                            (commitment_end, slot_end)
                        )

            slots = updated_slots

        free_slots.extend(slots)

    return sorted(free_slots)


def generate_schedule(
    tasks: list[dict],
    availability: dict,
    user_profile: dict
) -> dict:
    """
    Generate a daily schedule using priority-based greedy scheduling.

    Higher-priority tasks are scheduled first.
    Tasks are never shortened or silently omitted.
    """

    _validate_tasks(tasks)
    _validate_availability(availability)

    if not isinstance(user_profile, dict):
        raise ValueError("User profile must be a dictionary.")

    # Sort tasks by priority (highest first).
    # Use task_id for deterministic tie-breaking.
    sorted_tasks = sorted(
        tasks,
        key=lambda task: (-task["priority"], task["task_id"])
    )

    # Remove fixed commitments from available time.
    free_slots = _subtract_commitments(
        availability["available_windows"],
        availability["fixed_commitments"]
    )

    schedule = []
    unscheduled = []

    for task in sorted_tasks:

        duration = task["duration_minutes"]
        task_scheduled = False

        for index, (slot_start, slot_end) in enumerate(free_slots):

            available_duration = slot_end - slot_start

            if available_duration >= duration:

                start_time = slot_start
                end_time = start_time + duration

                schedule.append({
                    "task_id": task["task_id"],
                    "title": task["title"],
                    "category": task["category"],
                    "start": _to_time_string(start_time),
                    "end": _to_time_string(end_time),
                    "status": "pending"
                })

                if end_time < slot_end:
                    free_slots[index] = (end_time, slot_end)
                else:
                    free_slots.pop(index)

                task_scheduled = True
                break

        if not task_scheduled:
            unscheduled.append({
                "task_id": task["task_id"],
                "reason": "insufficient_time"
            })

    # Display scheduled tasks in chronological order.
    schedule.sort(key=lambda item: item["start"])

    return {
        "schedule": schedule,
        "unscheduled": unscheduled
    }
