# NEXORA — API Documentation

Base URL: `http://localhost:3001/api`

## Authentication
- `POST /auth/login` — Authenticate with email/password, returns JWT `accessToken` and user profile.
- `GET /auth/me` — Returns current authenticated user profile.

## Core HR Operations
- `GET /employees` — Search, filter, paginate employees (salary redacted by role).
- `GET /employees/:id` — Employee profile with attendance, leave, and cases.
- `POST /employees`, `PATCH /employees/:id`, `DELETE /employees/:id` — Admin employee management.
- `POST /attendance/clock-in`, `POST /attendance/clock-out` — Record attendance.
- `POST /attendance/sync` — Idempotent batch sync for offline PWA IndexedDB events.
- `POST /attendance/demo/missing-clock-out` — Trigger demo missing clock-out exception.
- `GET /leave/types`, `GET /leave/balances`, `GET /leave/requests`, `POST /leave/apply`, `PATCH /leave/requests/:id/decide`.
- `GET /payroll/summary`, `GET /payroll/records`, `GET /payroll/exceptions`, `PATCH /payroll/records/:id/approve`.
- `GET /approvals`, `PATCH /approvals/:id/decide`.

## Agentic AI & Intelligence
- `GET /autopilot/overview`, `PATCH /autopilot/config`, `POST /autopilot/monitor/run`, `POST /autopilot/cases/:id/respond`, `PATCH /autopilot/cases/:id/resolve`.
- `GET /sherlock/patterns`, `POST /sherlock/create-case`.
- `GET /digital-twin/simulations`, `POST /digital-twin/simulate`, `POST /digital-twin/simulations/:id/submit`.
- `GET /gmail/status`, `GET /gmail/auth-url`, `GET /gmail/messages`, `POST /gmail/demo/ingest`, `POST /gmail/messages/:id/reply`.
- `GET /dashboard/command-centre`, `POST /dashboard/intelligence/ask`, `GET /dashboard/reports`, `GET /dashboard/health`.
- `GET /automation/rules`, `GET /automation/executions`, `POST /automation/rules`, `PATCH /automation/rules/:id/toggle`, `POST /automation/rules/:id/execute`.
- `GET /audit` — Append-only audit log query.
