# NEXORA — Competition Demonstration Guide

## Demo Login Credentials (Password: `Nexora@2026`)
- **Super Admin:** `superadmin@nexora.io`
- **HR Admin:** `hr@nexora.io`
- **Payroll Admin:** `payroll@nexora.io`
- **Department Manager:** `manager@nexora.io`
- **Employee:** `employee@nexora.io`

---

## Demo 1 — Offline Attendance & Autopilot
1. Sign in as `employee@nexora.io` and navigate to **Attendance**.
2. Click **Simulate Offline Mode**, then click **Clock In**. Observe the event saved locally in IndexedDB with a unique `offlineEventId`.
3. Click **Arm Sync Failure Test**, click **Restore Connectivity**, and click **Sync Pending** to demonstrate graceful failure recovery, then click **Retry Sync** to confirm idempotent synchronization.
4. Click **Trigger Demo Missing Clock-Out**.
5. Sign in as `hr@nexora.io` (or `superadmin@nexora.io`) and open **NEXORA Autopilot**.
6. Click **Run Monitoring & Investigation Cycle** to inspect the evidence, shift/leave check, and suggested clarification message.
7. Enter an employee response and click **Record Response & Request Review**, then click **Authorize & Resolve**.
8. Open **Audit Trail** to verify the complete end-to-end history.

## Demo 2 — NEXORA Connect (Gmail Automation)
1. Open **NEXORA Connect** as HR Admin or Super Admin.
2. Click **Ingest Sample Payroll Email (Demo)** (or connect live Gmail via OAuth 2.0 when `GOOGLE_CLIENT_ID` is configured).
3. Inspect the AI classification, summary, and linked HR Case (`NX-GML-...`).
4. Review the suggested reply and click **Authorize & Send Reply**.

## Demo 3 — NEXORA Sherlock (Root Cause Intelligence)
1. Open **NEXORA Sherlock**.
2. Inspect the pre-seeded **Biometric Terminal Cluster: BIO-BLR-04** affecting 68 employees at Bengaluru HQ.
3. Review Confirmed Evidence vs Statistical Pattern vs AI Inference vs Unverified Hypotheses.
4. Click **Create Resolution Case** to open a tracked case.

## Demo 4 — Payroll Digital Twin
1. Open **Payroll Digital Twin** as Payroll Admin or Super Admin.
2. Select **Late-Coming Policy Change**, adjust Grace Days to `2`, and click **Run Deterministic Simulation**.
3. Inspect Baseline vs Simulated Payroll, Department-Level Impact chart, and Employee-Level Impact table.
4. Click **Submit for Human Review** and verify in **Payroll Intelligence** that live payroll remains unchanged.
