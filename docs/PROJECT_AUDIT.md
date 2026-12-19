# NEXORA — Project Audit & Implementation Plan

**Date:** 2026-12-17
**Workspace:** `c:\Users\niraj\Desktop\empulz_1`
**Target Platform:** NEXORA — Agentic AI Workforce Operations Platform

---

## 1. Existing Project Audit

### 1.1 Directory & File Inspection
- **Workspace state:** `c:\Users\niraj\Desktop\empulz_1` is currently an empty directory (0 files, 0 subdirectories).
- **Existing frontend/backend/database:** None present in the workspace.
- **Environment variables:** No `.env` or `.env.example` files exist yet.

### 1.2 Local Runtime & Tooling Availability
- **Node.js:** `v22.15.1`
- **npm:** `11.21.3`
- **Python:** `3.13.3`
- **NestJS CLI:** Installed globally (`nest.ps1`)
- **Docker:** Installed (`docker.exe`), though sandboxed pipe access may require host-level Docker Desktop or local PostgreSQL/Redis.

### 1.3 Gaps & Architectural Implications
Because the workspace is a clean slate, there are no broken imports, syntax errors, or legacy conflicts to untangle. However, we must build the entire modular architecture from the ground up while ensuring:
1. Clear separation of concerns across `frontend/`, `backend/`, `ai-service/`, and `docs/`.
2. Full local resilience: if PostgreSQL or Redis is not running in the sandboxed environment, we provide `docker-compose.yml`, `.env.example` files, Prisma schema + migrations + seed script, and clean error handling/fallback modes so builds, TypeScript checks, unit/API tests, and local runs work seamlessly.
3. Strict security boundaries: no API keys or DB credentials in `frontend/`, server-side RBAC enforcement, idempotent offline attendance sync, untrusted-input sanitization for Gmail, and deterministic financial calculations in Payroll Digital Twin & Payroll Intelligence.

---

## 2. Implementation Plan

### Phase 1 — Foundation & Architecture
- Create `docs/PROJECT_AUDIT.md`, `docker-compose.yml`, and `.env.example` files for `backend/`, `ai-service/`, and `frontend/`.
- Scaffold `backend/` (NestJS + TypeScript + Prisma + BullMQ + WebSockets), `ai-service/` (FastAPI + `google-genai` + Pydantic + LangGraph), and `frontend/` (React + TypeScript + Vite + Tailwind CSS + Recharts + Lucide React + TanStack Query + React Hook Form + Zod).

### Phase 2 — Database & Core HR Operations
- Design normalized Prisma schema covering Users, Roles, Employees, Departments, Locations, Shifts, Attendance (with idempotent offline event IDs), Leave, Payroll, Approvals, HRCases, Investigations, AgentExecutions, AutomationRules, GmailAccounts/Messages/Threads, Notifications, AuditLogs, PolicyDocuments, and Simulations.
- Build a realistic synthetic seed script (1,000 employees across 3 locations, multiple departments, shifts, attendance/leave/payroll records, and pre-built competition demo scenarios).
- Implement JWT authentication, bcrypt password hashing, and server-side RBAC across 5 roles (`SUPER_ADMIN`, `HR_ADMIN`, `PAYROLL_ADMIN`, `DEPARTMENT_MANAGER`, `EMPLOYEE`).

### Phase 3 — Agentic AI & Intelligence
- Build Python FastAPI `ai-service` using the official `google-genai` SDK with configurable `GEMINI_MODEL`, Pydantic structured outputs, retry/backoff, and graceful fallback when `GEMINI_API_KEY` is absent.
- Implement NEXORA Autopilot (Monitoring, Investigation, Communication, Resolution Coordinator, Audit agents + 4 configurable autonomy levels).
- Implement NEXORA Sherlock (deterministic grouping + Gemini root-cause explanation).
- Implement Payroll Digital Twin (100% deterministic simulation engine, never mutating live payroll).
- Implement HR Intelligence (RAG over policy documents + controlled read-only analytics intents).
- Implement Automation Centre (deterministic rule evaluation + idempotency keys + execution logs).

### Phase 4 — NEXORA Connect (Gmail Integration) & Offline PWA
- Implement Gmail OAuth 2.0 flow, History API / message ingestion, idempotent deduplication, Gemini classification, and clearly labeled Demo Email Ingestion mode.
- Implement Offline-First Attendance PWA with Service Worker, IndexedDB queue, unique event IDs, online/offline status, failed-sync retry, and idempotent backend sync.

### Phase 5 — Verification & Documentation
- Run TypeScript checks, frontend Vite production build, backend NestJS build and unit/API tests, and Python AI service tests.
- Complete `docs/ARCHITECTURE.md`, `docs/API_DOCUMENTATION.md`, and `docs/DEMO_GUIDE.md`.
