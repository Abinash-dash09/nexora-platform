from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ONLINE"
    assert "model" in data


def test_autopilot_investigate_fallback():
    res = client.post(
        "/api/v1/autopilot/investigate",
        json={
            "exceptionType": "MISSING_CLOCK_OUT",
            "description": "No clock-out found",
            "employeeName": "Aarav Sharma",
            "shiftName": "General Day Shift",
            "recentAttendanceCount": 5,
            "approvedLeavesCount": 0,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert "Aarav Sharma" in data["summary"]
    assert 0 <= data["confidence"] <= 1


def test_gmail_classify_payroll():
    res = client.post(
        "/api/v1/gmail/classify",
        json={
            "sender": "emp@nexora-demo.io",
            "subject": "Urgent: Unexpected salary deduction",
            "bodyText": "Please check my December payslip deduction.",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["category"] == "Payroll Issue"
    assert data["priority"] == "HIGH"
