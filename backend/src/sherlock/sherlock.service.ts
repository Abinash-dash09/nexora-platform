import { Injectable } from '@nestjs/common';
import { CaseStatus, ExceptionSeverity } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AiClientService } from '../common/ai-client.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class SherlockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
    private readonly auditService: AuditService,
  ) {}

  async analyzePatterns() {
    const openExceptions = await this.prisma.attendanceException.findMany({
      where: { status: 'OPEN' },
      include: {
        employee: { include: { department: true, location: true } },
        location: true,
      },
    });

    // Deterministic grouping by deviceId + location
    const deviceGroups = new Map<string, typeof openExceptions>();
    for (const ex of openExceptions) {
      if (ex.deviceId) {
        const key = `${ex.deviceId}::${ex.location?.name || 'Unknown'}`;
        const list = deviceGroups.get(key) || [];
        list.push(ex);
        deviceGroups.set(key, list);
      }
    }

    const patterns: any[] = [];
    for (const [key, group] of deviceGroups.entries()) {
      if (group.length >= 2) {
        const [deviceId, locationName] = key.split('::');
        const affectedDepartments = Array.from(new Set(group.map((g) => g.employee.department.name)));
        const uniqueEmployees = Array.from(new Set(group.map((g) => g.employeeId)));

        const aiExplanation = await this.aiClient.post(
          '/api/v1/sherlock/explain',
          {
            patternType: 'DEVICE_SYNC_CLUSTER',
            deviceId,
            locationName,
            affectedCount: uniqueEmployees.length,
            affectedDepartments,
          },
          {
            suspectedRootCause: `Attendance device ${deviceId} synchronization failure at ${locationName}`,
            explanation: `${uniqueEmployees.length} employees at ${locationName} share open attendance exceptions tied to biometric terminal ${deviceId}.`,
            recommendedSteps: [
              `Inspect network & firmware sync logs on terminal ${deviceId}`,
              'Trigger manual punch buffer pull from device',
              'Notify affected department managers that absences are under technical investigation',
            ],
            confidence: uniqueEmployees.length >= 10 ? 0.94 : 0.78,
          },
        );

        patterns.push({
          id: `pattern-${deviceId}`,
          title: `Biometric Terminal Cluster: ${deviceId}`,
          affectedEmployeesCount: uniqueEmployees.length,
          affectedDepartments,
          affectedLocations: [locationName],
          suspectedRootCause: aiExplanation.suspectedRootCause,
          confidence: aiExplanation.confidence,
          confirmedEvidence: [
            `${group.length} open exceptions reference deviceId = ${deviceId}`,
            `All ${uniqueEmployees.length} affected employees are assigned to ${locationName}`,
          ],
          statisticalPattern: `${Math.round((group.length / Math.max(1, openExceptions.length)) * 100)}% of all open attendance exceptions originate from ${deviceId}.`,
          aiInference: aiExplanation.explanation,
          unverifiedHypotheses: ['Possible local LAN switch outage or NTP clock drift on terminal'],
          recommendedSteps: aiExplanation.recommendedSteps,
          sampleEmployees: group.slice(0, 8).map((g) => ({
            id: g.employee.id,
            employeeCode: g.employee.employeeCode,
            fullName: g.employee.fullName,
            department: g.employee.department.name,
          })),
        });
      }
    }

    return {
      totalOpenExceptions: openExceptions.length,
      patternsDetected: patterns.length,
      patterns,
      analyzedAt: new Date().toISOString(),
    };
  }

  async createCaseFromPattern(payload: { title: string; suspectedRootCause: string; affectedCount: number; location?: string }, actor: any) {
    const count = await this.prisma.hRCase.count();
    const caseNumber = `NX-SHK-${2001 + count}`;

    const hrCase = await this.prisma.hRCase.create({
      data: {
        caseNumber,
        title: payload.title,
        category: 'ROOT_CAUSE',
        priority: ExceptionSeverity.HIGH,
        status: CaseStatus.OPEN,
        source: 'SHERLOCK',
        assignedOwnerId: actor.userId,
        description: `Sherlock Root Cause Investigation: ${payload.suspectedRootCause} (${payload.affectedCount} employees affected at ${payload.location || 'Office'}).`,
        aiSummary: payload.suspectedRootCause,
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SHERLOCK_CASE_CREATED',
      entityType: 'HRCase',
      entityId: hrCase.id,
      hrCaseId: hrCase.id,
    });

    return hrCase;
  }
}
