# NEXORA — Architecture Overview

## 1. System Topology
- **Frontend (`frontend/`):** React 18, TypeScript, Vite, Tailwind CSS, Recharts, TanStack Query, Offline-First PWA (Service Worker + IndexedDB queue).
- **Core Backend (`backend/`):** NestJS, TypeScript, Prisma ORM, PostgreSQL (`pgvector/pgvector:pg16`), BullMQ + Redis (with synchronous fallback when Redis is offline), Socket.IO WebSockets, Google OAuth 2.0 (`googleapis`).
- **AI Service (`ai-service/`):** Python 3, FastAPI, Official `google-genai` SDK, Pydantic v2 structured JSON validation, exponential backoff retries, and deterministic fallback when `GEMINI_API_KEY` is unset.

## 2. Security & Authorization Boundaries
- **Server-Side RBAC:** 5 roles (`SUPER_ADMIN`, `HR_ADMIN`, `PAYROLL_ADMIN`, `DEPARTMENT_MANAGER`, `EMPLOYEE`) enforced via `JwtAuthGuard` and `RolesGuard`.
- **Salary Confidentiality:** Salary components are stripped on the backend for unauthorized roles.
- **Human-in-the-Loop:** NEXORA Autopilot, Payroll Digital Twin, and NEXORA Connect never mutate live payroll or send consequential external emails without explicit authorized human approval.
- **Untrusted Input Isolation:** Incoming Gmail content is wrapped in `<UNTRUSTED_EMAIL>` delimiters and validated via Pydantic schemas.
