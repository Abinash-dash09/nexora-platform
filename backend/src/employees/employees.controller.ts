import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { EmployeesService } from './employees.service';

@Controller('employees')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Get('metadata')
  async metadata() {
    return this.employeesService.getMetadata();
  }

  @Get()
  async list(
    @Query('search') search?: string,
    @Query('departmentId') departmentId?: string,
    @Query('locationId') locationId?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    return this.employeesService.findAll(
      {
        search,
        departmentId,
        locationId,
        status,
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
      },
      req.user,
    );
  }

  @Get(':id')
  async getOne(@Param('id') id: string, @Req() req: any) {
    return this.employeesService.findOne(id, req.user);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async create(@Body() body: any, @Req() req: any) {
    return this.employeesService.create(body, req.user);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.employeesService.update(id, body, req.user);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async deactivate(@Param('id') id: string, @Req() req: any) {
    return this.employeesService.deactivate(id, req.user);
  }
}
