from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class AutopilotInvestigateRequest(BaseModel):
    exceptionType: str
    description: str
    employeeName: str
    shiftName: str = "General Day Shift"
    recentAttendanceCount: int = 0
    approvedLeavesCount: int = 0


class AutopilotInvestigateResponse(BaseModel):
    rootCause: str
    confidence: float = Field(ge=0.0, le=1.0)
    summary: str
    actionPlan: List[str]
    suggestedMessage: str


class SherlockExplainRequest(BaseModel):
    patternType: str
    deviceId: str
    locationName: str
    affectedCount: int
    affectedDepartments: List[str]


class SherlockExplainResponse(BaseModel):
    suspectedRootCause: str
    explanation: str
    recommendedSteps: List[str]
    confidence: float = Field(ge=0.0, le=1.0)


class GmailClassifyRequest(BaseModel):
    sender: str
    subject: str
    bodyText: str


class GmailClassifyResponse(BaseModel):
    category: str
    priority: str
    summary: str
    requestedAction: str
    missingInformation: List[str]
    suggestedReply: str


class IntelligenceAskRequest(BaseModel):
    question: str
    userRole: str
    contextData: Dict[str, Any]


class IntelligenceAskResponse(BaseModel):
    answer: str
    sources: List[str]
    recommendedActions: List[str]
