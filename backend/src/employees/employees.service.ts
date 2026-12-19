import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EmploymentStatus, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private canViewSalary(viewerRole: string, viewerEmployeeId: string | undefined, targetEmployeeId: string): boolean {
    if (([Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN] as Role[]).includes(viewerRole as Role)) {
      return true;
    }
    return viewerEmployeeId === targetEmployeeId;
  }

  private sanitizeEmployee(emp: any, viewerRole: string, viewerEmployeeId?: string) {
    if (!emp) return emp;
    if (this.canViewSalary(viewerRole, viewerEmployeeId, emp.id)) {
      return emp;
    }
    const { baseSalary, hra, allowances, standardDeduction, ...safe } = emp;
    return { ...safe, salaryRestricted: true };
  }

  async findAll(
    query: { search?: string; departmentId?: string; locationId?: string; status?: string; page?: number; limit?: number },
    viewer: { role: string; employeeId?: string },
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const where: any = {};

    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { employeeCode: { contains: query.search, mode: 'insensitive' } },
        { designation: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.locationId) where.locationId = query.locationId;
    if (query.status) where.employmentStatus = query.status;

    // Department manager sees their department or self
    if (viewer.role === Role.DEPARTMENT_MANAGER && viewer.employeeId) {
      const mgr = await this.prisma.employee.findUnique({ where: { id: viewer.employeeId } });
      if (mgr) where.departmentId = mgr.departmentId;
    } else if (viewer.role === Role.EMPLOYEE && viewer.employeeId) {
      where.id = viewer.employeeId;
    }

    const [items, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        include: { department: true, location: true, shift: true },
        orderBy: { employeeCode: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      items: items.map((e) => this.sanitizeEmployee(e, viewer.role, viewer.employeeId)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, viewer: { role: string; employeeId?: string }) {
    if (viewer.role === Role.EMPLOYEE && viewer.employeeId !== id) {
      throw new ForbiddenException('Employees can only view their own profile');
    }
    const emp = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        location: true,
        shift: true,
        manager: { select: { id: true, fullName: true, employeeCode: true, designation: true } },
        attendanceRecords: { orderBy: { date: 'desc' }, take: 15 },
        leaveRequests: { include: { leaveType: true }, orderBy: { createdAt: 'desc' }, take: 10 },
        leaveBalances: { include: { leaveType: true }, where: { year: 2026 } },
        hrCases: { orderBy: { createdAt: 'desc' }, take: 10 },
        payrollRecords: this.canViewSalary(viewer.role, viewer.employeeId, id)
          ? { orderBy: { periodLabel: 'desc' }, take: 6 }
          : false,
      },
    });
    if (!emp) throw new NotFoundException('Employee not found');
    return this.sanitizeEmployee(emp, viewer.role, viewer.employeeId);
  }

  async create(dto: any, actor: any) {
    const count = await this.prisma.employee.count();
    const employeeCode = dto.employeeCode || `NX-${String(count + 1).padStart(4, '0')}`;
    const emp = await this.prisma.employee.create({
      data: {
        employeeCode,
        fullName: dto.fullName,
        email: dto.email.toLowerCase(),
        phone: dto.phone,
        designation: dto.designation,
        departmentId: dto.departmentId,
        locationId: dto.locationId,
        shiftId: dto.shiftId,
        managerId: dto.managerId || null,
        joiningDate: new Date(dto.joiningDate || Date.now()),
        employmentType: dto.employmentType || 'FULL_TIME',
        baseSalary: dto.baseSalary ?? 60000,
        hra: dto.hra ?? 24000,
        allowances: dto.allowances ?? 9000,
        standardDeduction: dto.standardDeduction ?? 7200,
      },
      include: { department: true, location: true, shift: true },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'EMPLOYEE_CREATED',
      entityType: 'Employee',
      entityId: emp.id,
      newValueJson: { employeeCode: emp.employeeCode, fullName: emp.fullName, departmentId: emp.departmentId },
    });
    return emp;
  }

  async update(id: string, dto: any, actor: any) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Employee not found');

    const updated = await this.prisma.employee.update({
      where: { id },
      data: {
        fullName: dto.fullName ?? existing.fullName,
        phone: dto.phone ?? existing.phone,
        designation: dto.designation ?? existing.designation,
        departmentId: dto.departmentId ?? existing.departmentId,
        locationId: dto.locationId ?? existing.locationId,
        shiftId: dto.shiftId ?? existing.shiftId,
        employmentStatus: dto.employmentStatus ?? existing.employmentStatus,
      },
      include: { department: true, location: true, shift: true },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'EMPLOYEE_UPDATED',
      entityType: 'Employee',
      entityId: id,
      previousValueJson: { designation: existing.designation, status: existing.employmentStatus },
      newValueJson: { designation: updated.designation, status: updated.employmentStatus },
    });
    return updated;
  }

  async deactivate(id: string, actor: any) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Employee not found');

    const updated = await this.prisma.employee.update({
      where: { id },
      data: { employmentStatus: EmploymentStatus.TERMINATED },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'EMPLOYEE_DEACTIVATED',
      entityType: 'Employee',
      entityId: id,
      previousValueJson: { employmentStatus: existing.employmentStatus },
      newValueJson: { employmentStatus: EmploymentStatus.TERMINATED },
    });
    return updated;
  }

  async getMetadata() {
    const [departments, locations, shifts] = await Promise.all([
      this.prisma.department.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.location.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.shift.findMany({ orderBy: { name: 'asc' } }),
    ]);
    return { departments, locations, shifts };
  }
}
