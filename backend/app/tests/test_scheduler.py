
import json
from pathlib import Path

from backend.app.services.ml_engine.scheduler import generate_schedule


PROJECT_ROOT = Path(__file__).resolve().parents[3]

TASKS_FILE = PROJECT_ROOT / "shared" / "mock_data" / "tasks.json"
AVAILABILITY_FILE = PROJECT_ROOT / "shared" / "mock_data" / "availability.json"


def load_fixture_data():
    """Load existing project test data."""

    with open(TASKS_FILE, encoding="utf-8") as file:
        tasks = json.load(file)

    with open(AVAILABILITY_FILE, encoding="utf-8") as file:
        availability = json.load(file)

    return tasks, availability


def test_fixture_schedule():
    """Test scheduling using existing project fixtures."""

    tasks, availability = load_fixture_data()

    result = generate_schedule(tasks, availability, {})

    assert len(result["schedule"]) == 1
    assert result["schedule"][0]["task_id"] == "t001"
    assert result["schedule"][0]["start"] == "17:00"
    assert result["schedule"][0]["end"] == "17:45"
    assert result["unscheduled"] == []


def test_priority_order():
    """Test that higher-priority tasks are scheduled first."""

    tasks = [
        {
            "task_id": "t002",
            "title": "Read a book",
            "category": "personal",
            "duration_minutes": 30,
            "priority": 2
        },
        {
            "task_id": "t001",
            "title": "Study Python",
            "category": "education",
            "duration_minutes": 30,
            "priority": 5
        }
    ]

    availability = {
        "date": "2026-12-01",
        "timezone": "Asia/Kolkata",
        "available_windows": [
            {"start": "17:00", "end": "18:00"}
        ],
        "fixed_commitments": []
    }

    result = generate_schedule(tasks, availability, {})

    assert result["schedule"][0]["task_id"] == "t001"
    assert result["schedule"][1]["task_id"] == "t002"


def test_insufficient_time():
    """Test that tasks are not shortened when time is insufficient."""

    tasks = [
        {
            "task_id": "t001",
            "title": "Study Python",
            "category": "education",
            "duration_minutes": 90,
            "priority": 5
        }
    ]

    availability = {
        "date": "2026-12-01",
        "timezone": "Asia/Kolkata",
        "available_windows": [
            {"start": "17:00", "end": "18:00"}
        ],
        "fixed_commitments": []
    }

    result = generate_schedule(tasks, availability, {})

    assert result["schedule"] == []
    assert result["unscheduled"] == [
        {
            "task_id": "t001",
            "reason": "insufficient_time"
        }
    ]


def test_fixed_commitment_is_respected():
    """Test that tasks do not overlap fixed commitments."""

    tasks = [
        {
            "task_id": "t003",
            "title": "Study robotics",
            "category": "education",
            "duration_minutes": 45,
            "priority": 5
        }
    ]

    availability = {
        "date": "2026-12-01",
        "timezone": "Asia/Kolkata",
        "available_windows": [
            {"start": "17:00", "end": "19:00"}
        ],
        "fixed_commitments": [
            {
                "title": "Personal commitment",
                "start": "17:30",
                "end": "18:00"
            }
        ]
    }

    result = generate_schedule(tasks, availability, {})

    assert result["schedule"][0]["start"] == "18:00"
    assert result["schedule"][0]["end"] == "18:45"
    assert result["unscheduled"] == []
