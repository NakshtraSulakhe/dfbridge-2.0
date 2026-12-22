import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import { ClientsService } from './clients.service';

const saveClientSchema = z.object({
  clientCode: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(200),
  website: z.string().trim().max(255).optional(),
  industry: z.string().trim().max(120).optional(),
  country: z.string().trim().max(120).optional(),
  tags: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(5000).optional(),
});

const contactSchema = z.object({
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().max(255).optional(),
  phone: z.string().trim().max(50).optional(),
  title: z.string().trim().max(120).optional(),
});

const createClientUserSchema = z.object({
  username: z.string().trim().min(2).max(100),
  fullName: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(255),
  role: z.string().trim().min(1).max(50),
  password: z.string().max(128).optional(),
  isActive: z.boolean().optional(),
});

const billingSchema = z.object({
  billingName: z.string().trim().max(180).optional(),
  billingEmail: z.string().trim().max(180).optional(),
  billingPhone: z.string().trim().max(40).optional(),
  billingAddress: z.string().trim().max(2000).optional(),
  taxId: z.string().trim().max(120).optional(),
  bankName: z.string().trim().max(180).optional(),
  bankAccountName: z.string().trim().max(180).optional(),
  bankAccountNumber: z.string().trim().max(120).optional(),
  bankIfscSwift: z.string().trim().max(120).optional(),
  bankIban: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

const ownershipSchema = z.object({
  ownerId: z.coerce.number().int().positive(),
  managerId: z.coerce.number().int().positive().nullable().optional(),
});

@ApiTags('Directories - Client Management')
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @RequirePermission('clients.access', 'clients.directory.page', 'dashboard.client')
  @Get()
  @ApiOperation({ summary: 'List clients directory with ownership, tags, and campaign counts' })
  listClients(@Req() req: AuthenticatedRequest, @Query('q') q?: string) {
    return this.clientsService.listClients(req.user!, q);
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Get('ownership-candidates')
  @ApiOperation({ summary: 'List active internal users eligible for client ownership/manager assignment' })
  getOwnershipCandidates(@Req() req: AuthenticatedRequest) {
    return this.clientsService.getOwnershipCandidates(req.user!);
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Post('check-duplicate')
  @ApiOperation({ summary: 'Check duplicate clients by name or website domain' })
  checkDuplicate(
    @Body() body: { name?: string; website?: string; excludeId?: number },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.findDuplicateClients(
      body.name || '',
      body.website || '',
      Number(body.excludeId || 0),
      req.user!,
    );
  }

  @RequirePermission('clients.access', 'clients.directory.page', 'clients.users.manage', 'clients.billing.page', 'dashboard.client')
  @Get(':id')
  @ApiOperation({ summary: 'Get client details, contacts, billing, portal users, ownership, and campaigns' })
  getClient(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.clientsService.getClientById(id, req.user!);
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Post()
  @ApiOperation({ summary: 'Create a new client with tags' })
  createClient(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = saveClientSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.saveClient(null, parsed.data, req.user!);
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Patch(':id')
  @ApiOperation({ summary: 'Update an existing client and tags' })
  updateClient(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = saveClientSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.saveClient(id, parsed.data, req.user!);
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Post(':id/contacts')
  @ApiOperation({ summary: 'Add a contact to a client' })
  addContact(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.addContact(id, parsed.data, req.user!);
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Patch(':id/contacts/:contactId')
  @ApiOperation({ summary: 'Update a client contact' })
  updateContact(
    @Param('id', ParseIntPipe) id: number,
    @Param('contactId', ParseIntPipe) contactId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.updateContact(id, contactId, parsed.data, req.user!);
  }

  @RequirePermission('clients.access', 'clients.users.manage', 'clients.users.page')
  @Get(':id/users')
  @ApiOperation({ summary: 'List paginated client portal users' })
  getUsers(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Query('q') q?: string,
    @Query('page') page?: string,
  ) {
    return this.clientsService.getClientUsers(id, req.user!, q, page ? Number(page) : 1);
  }

  @RequirePermission('clients.access', 'clients.users.manage', 'clients.users.page')
  @Post(':id/users')
  @ApiOperation({ summary: 'Create a client portal login (client_admin or client_sdr) and sync campaigns' })
  createUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = createClientUserSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.createClientUser(id, parsed.data, req.user!);
  }

  @RequirePermission('clients.access', 'clients.users.manage', 'clients.users.page')
  @Patch(':id/users/:userId/active')
  @ApiOperation({ summary: 'Activate or deactivate a client portal user' })
  setUserActive(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() body: { isActive: boolean },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.setClientUserActive(id, userId, Boolean(body.isActive), req.user!);
  }

  @RequirePermission('clients.access', 'clients.users.manage', 'clients.users.page')
  @Get(':id/users/:userId/campaigns')
  @ApiOperation({ summary: 'List client campaigns and assigned campaigns for a client user' })
  getUserCampaigns(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.getClientUserCampaigns(id, userId, req.user!);
  }

  @RequirePermission('clients.access', 'clients.users.manage', 'clients.users.page')
  @Put(':id/users/:userId/campaigns')
  @ApiOperation({ summary: 'Save campaign assignments for a client user' })
  saveUserCampaigns(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() body: { campaignIds: number[] },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.saveClientUserCampaigns(
      id,
      userId,
      Array.isArray(body.campaignIds) ? body.campaignIds : [],
      req.user!,
    );
  }

  @RequirePermission('clients.access', 'clients.directory.page')
  @Put(':id/ownership')
  @ApiOperation({ summary: 'Assign or reassign Sales owner and manager for a client' })
  updateOwnership(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = ownershipSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.updateClientOwnership(
      id,
      parsed.data.ownerId,
      parsed.data.managerId ?? null,
      req.user!,
    );
  }

  @RequirePermission('clients.access', 'clients.billing.page', 'dashboard.client')
  @Get(':id/billing')
  @ApiOperation({ summary: 'Get client billing profile' })
  getBilling(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.clientsService.getBillingProfile(id, req.user!);
  }

  @RequirePermission('clients.access', 'clients.billing.page', 'dashboard.client')
  @Put(':id/billing')
  @ApiOperation({ summary: 'Save client billing profile (read-only for client_sdr)' })
  saveBilling(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = billingSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.clientsService.upsertBillingProfile(id, parsed.data, req.user!);
  }

  @RequirePermission('clients.access', 'clients.campaigns.page', 'campaigns.view', 'dashboard.client')
  @Get(':id/campaigns')
  @ApiOperation({ summary: 'List campaigns belonging to this client (read-only)' })
  getCampaigns(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.clientsService.getClientCampaigns(id, req.user!);
  }

  @RequirePermission('clients.access', 'clients.leads.page', 'leads.view', 'dashboard.client')
  @Get(':id/leads')
  @ApiOperation({ summary: 'List delivered/accepted leads belonging to this client (read-only)' })
  getLeads(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.clientsService.getClientLeads(id, req.user!);
  }
}
