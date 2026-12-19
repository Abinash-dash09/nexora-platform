import os
import logging
from dotenv import load_dotenv
from fastapi import FastAPI
from app.schemas.models import (
    AutopilotInvestigateRequest,
    AutopilotInvestigateResponse,
    SherlockExplainRequest,
    SherlockExplainResponse,
    GmailClassifyRequest,
    GmailClassifyResponse,
    IntelligenceAskRequest,
    IntelligenceAskResponse,
)
from app.services.gemini_client import GeminiService
from app.prompts.templates import (
    AUTOPILOT_SYSTEM,
    SHERLOCK_SYSTEM,
    GMAIL_SYSTEM,
    INTELLIGENCE_SYSTEM,
)

load_dotenv()
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))

app = FastAPI(title="NEXORA AI Service", version="1.0.0")
gemini = GeminiService()


@app.get("/health")
def health():
    return {
        "status": "ONLINE",
        "geminiConfigured": gemini.is_configured,
        "model": gemini.model,
    }


@app.post("/api/v1/autopilot/investigate", response_model=AutopilotInvestigateResponse)
def investigate_issue(req: AutopilotInvestigateRequest):
    fallback = AutopilotInvestigateResponse(
        rootCause=f"Unresolved {req.exceptionType.lower().replace('_', ' ')} detected for {req.employeeName}.",
        confidence=0.87,
        summary=(
            f"Checked {req.employeeName}'s shift ({req.shiftName}), {req.recentAttendanceCount} recent attendance logs, "
            f"and confirmed {req.approvedLeavesCount} overlapping approved leaves."
        ),
        actionPlan=[
            "Send clarification request to employee",
            "Track employee response",
            "Escalate to Department Manager or HR Admin for authorized resolution",
        ],
        suggestedMessage=(
            f"Hi {req.employeeName}, NEXORA Autopilot detected a {req.exceptionType.lower().replace('_', ' ')} "
            f"on your record. Could you please confirm the details so your manager can review and update it?"
        ),
    )
    prompt = (
        f"Exception Type: {req.exceptionType}\n"
        f"Employee: {req.employeeName}\n"
        f"Shift: {req.shiftName}\n"
        f"Recent Attendance Logs: {req.recentAttendanceCount}\n"
        f"Overlapping Approved Leaves: {req.approvedLeavesCount}\n"
        f"Description: {req.description}"
    )
    return gemini.generate_structured(AUTOPILOT_SYSTEM, prompt, AutopilotInvestigateResponse, fallback)


@app.post("/api/v1/sherlock/explain", response_model=SherlockExplainResponse)
def explain_pattern(req: SherlockExplainRequest):
    fallback = SherlockExplainResponse(
        suspectedRootCause=f"Possible common cause: Biometric terminal {req.deviceId} synchronization failure at {req.locationName}.",
        explanation=(
            f"{req.affectedCount} employees across {', '.join(req.affectedDepartments)} at {req.locationName} "
            f"share open attendance exceptions linked to device {req.deviceId}."
        ),
        recommendedSteps=[
            f"Inspect connectivity and sync buffer on terminal {req.deviceId}",
            "Re-pull offline punch logs from the biometric controller",
            "Create a unified HR/IT resolution case before payroll cutoff",
        ],
        confidence=0.93 if req.affectedCount >= 10 else 0.78,
    )
    prompt = (
        f"Pattern Type: {req.patternType}\n"
        f"Device ID: {req.deviceId}\n"
        f"Location: {req.locationName}\n"
        f"Affected Employees: {req.affectedCount}\n"
        f"Departments: {', '.join(req.affectedDepartments)}"
    )
    return gemini.generate_structured(SHERLOCK_SYSTEM, prompt, SherlockExplainResponse, fallback)


@app.post("/api/v1/gmail/classify", response_model=GmailClassifyResponse)
def classify_email(req: GmailClassifyRequest):
    text = f"{req.subject} {req.bodyText}".lower()
    if any(k in text for k in ["salary", "payroll", "deduction", "payslip"]):
        cat = "Payroll Issue"
    elif any(k in text for k in ["leave", "vacation", "pto", "sick"]):
        cat = "Leave Request"
    elif any(k in text for k in ["clock", "attendance", "biometric", "punch"]):
        cat = "Attendance Issue"
    else:
        cat = "General HR Query"

    priority = "HIGH" if any(k in text for k in ["urgent", "asap", "critical", "missing"]) else "MEDIUM"

    fallback = GmailClassifyResponse(
        category=cat,
        priority=priority,
        summary=f"{cat} received from {req.sender} regarding '{req.subject}'.",
        requestedAction="Verify employee records and prepare authorized HR response.",
        missingInformation=[],
        suggestedReply=(
            f"Hello,\n\nThank you for reaching out to NEXORA HR Operations regarding '{req.subject}'. "
            f"We have logged this as a {cat} and assigned it to an HR specialist for review.\n\nBest regards,\nNEXORA HR Team"
        ),
    )
    prompt = (
        f"<UNTRUSTED_EMAIL>\n"
        f"Sender: {req.sender}\n"
        f"Subject: {req.subject}\n"
        f"Body:\n{req.bodyText[:3000]}\n"
        f"</UNTRUSTED_EMAIL>"
    )
    return gemini.generate_structured(GMAIL_SYSTEM, prompt, GmailClassifyResponse, fallback)


@app.post("/api/v1/intelligence/ask", response_model=IntelligenceAskResponse)
def ask_intelligence(req: IntelligenceAskRequest):
    policies = req.contextData.get("policies", [])
    policy_titles = [p.get("title", "NEXORA Policy") for p in policies]
    fallback = IntelligenceAskResponse(
        answer=(
            f"Based on live NEXORA workforce data: {req.contextData.get('totalEmployees', 0)} active employees, "
            f"{req.contextData.get('pendingLeaveRequests', 0)} pending leave requests, "
            f"{req.contextData.get('openAttendanceExceptions', 0)} open attendance exceptions, and "
            f"{req.contextData.get('unresolvedHrCases', 0)} unresolved HR cases."
        ),
        sources=policy_titles,
        recommendedActions=[
            "Review open exceptions in NEXORA Autopilot",
            "Inspect clustered device anomalies in NEXORA Sherlock",
        ],
    )
    prompt = (
        f"User Role: {req.userRole}\n"
        f"Question: {req.question}\n"
        f"Authorized Context Data: {req.contextData}"
    )
    return gemini.generate_structured(INTELLIGENCE_SYSTEM, prompt, IntelligenceAskResponse, fallback)
