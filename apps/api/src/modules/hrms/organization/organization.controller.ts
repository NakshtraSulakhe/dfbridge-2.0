import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import {
  departmentUpsertSchema,
  designationUpsertSchema,
  reportingUpdateSchema,
  teamMemberSchema,
  teamUpsertSchema,
} from './organization.dto';
import { OrganizationService } from './organization.service';

@ApiTags('HRMS - Organization')
@Controller('hrms')
export class OrganizationController {
  constructor(private readonly orgService: OrganizationService) {}

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get('departments')
  @ApiOperation({ summary: 'List departments with head and employee count' })
  listDepartments() {
    return this.orgService.getDepartments();
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Post('departments')
  @ApiOperation({ summary: 'Create a department' })
  createDepartment(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = departmentUpsertSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.createDepartment(
      parsed.data.name,
      parsed.data.headUserId ?? null,
      parsed.data.isActive,
      req.user!,
    );
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Patch('departments/:id')
  @ApiOperation({ summary: 'Update a department' })
  updateDepartment(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const parsed = departmentUpsertSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.updateDepartment(
      id,
      parsed.data.name,
      parsed.data.headUserId ?? null,
      parsed.data.isActive,
    );
  }

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get('designations')
  @ApiOperation({ summary: 'List designations' })
  listDesignations() {
    return this.orgService.getDesignations();
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Post('designations')
  @ApiOperation({ summary: 'Create a designation' })
  createDesignation(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = designationUpsertSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.createDesignation(
      parsed.data.name,
      parsed.data.departmentId ?? null,
      parsed.data.isActive,
      req.user!,
    );
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Patch('designations/:id')
  @ApiOperation({ summary: 'Update a designation' })
  updateDesignation(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const parsed = designationUpsertSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.updateDesignation(
      id,
      parsed.data.name,
      parsed.data.departmentId ?? null,
      parsed.data.isActive,
    );
  }

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get('job-functions')
  @ApiOperation({ summary: 'List job functions' })
  listJobFunctions() {
    return this.orgService.getJobFunctions();
  }

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get('teams')
  @ApiOperation({ summary: 'List teams with manager, department, and members' })
  listTeams() {
    return this.orgService.getTeams();
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Post('teams')
  @ApiOperation({ summary: 'Create a team' })
  createTeam(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = teamUpsertSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.createTeam(
      parsed.data.teamName,
      parsed.data.managerUserId,
      parsed.data.departmentId ?? null,
      parsed.data.isActive,
      req.user!,
    );
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Patch('teams/:id')
  @ApiOperation({ summary: 'Update a team' })
  updateTeam(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = teamUpsertSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.updateTeam(
      id,
      parsed.data.teamName,
      parsed.data.managerUserId,
      parsed.data.departmentId ?? null,
      parsed.data.isActive,
      req.user!,
    );
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Post('teams/:id/members')
  @ApiOperation({ summary: 'Add or update team member' })
  addTeamMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = teamMemberSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.addTeamMember(
      id,
      parsed.data.userId,
      parsed.data.memberRole,
      req.user!,
    );
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Delete('teams/:id/members/:userId')
  @ApiOperation({ summary: 'Remove team member' })
  removeTeamMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.orgService.removeTeamMember(id, userId);
  }

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get('employees/:id/reporting')
  @ApiOperation({ summary: 'Get reporting manager and direct reports for an employee' })
  getReporting(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.getReporting(id);
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Patch('employees/:id/reporting')
  @ApiOperation({ summary: 'Update reporting manager with circular hierarchy check' })
  updateReporting(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = reportingUpdateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.orgService.updateReporting(id, parsed.data.reportingManagerId, req.user!);
  }

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get('organization/tree')
  @ApiOperation({ summary: 'Get full organizational hierarchy data from MySQL' })
  getOrganizationTree() {
    return this.orgService.getOrganizationTree();
  }
}
