import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import { FormsService } from './forms.service';

const formSchemaZ = z.object({
  name: z.string().trim().min(1).max(150),
  schema: z.object({
    fields: z.array(
      z.object({
        key: z.string().trim().min(1),
        label: z.string().trim().min(1),
        type: z.string().trim().default('text'),
        required: z.boolean().optional(),
        visible: z.boolean().optional(),
        options: z.array(z.string()).optional(),
        duplicate_check: z.boolean().optional(),
        accepted_duplicates: z.coerce.number().int().optional(),
      }),
    ),
  }),
});

@ApiTags('Campaigns - Dynamic Forms')
@Controller('forms')
export class FormsController {
  constructor(private readonly formsService: FormsService) {}

  @RequirePermission('forms.manage', 'forms.manage.page')
  @Get()
  @ApiOperation({ summary: 'List dynamic forms with field count and Live lock status' })
  listForms(@Req() req: AuthenticatedRequest) {
    return this.formsService.listForms(req.user!);
  }

  @RequirePermission('forms.manage', 'forms.manage.page')
  @Get(':id')
  @ApiOperation({ summary: 'Get form schema, assigned campaigns, and Live lock state' })
  getForm(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.formsService.getFormById(id, req.user!);
  }

  @RequirePermission('forms.manage', 'forms.manage.page')
  @Post()
  @ApiOperation({ summary: 'Create or reuse form by SHA-256 fingerprint' })
  createForm(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = formSchemaZ.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.formsService.createOrReuseForm(parsed.data.name, parsed.data.schema, req.user!);
  }

  @RequirePermission('forms.manage', 'forms.manage.page')
  @Patch(':id')
  @ApiOperation({ summary: 'Update form schema (enforces Live campaign structural lock)' })
  updateForm(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = formSchemaZ.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.formsService.updateForm(id, parsed.data.name, parsed.data.schema, req.user!);
  }

  @RequirePermission('forms.manage', 'forms.manage.page')
  @Post(':id/copy')
  @ApiOperation({ summary: 'Create editable copy of a Live-locked form using copy_nonce' })
  copyForm(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { newName?: string; copyNonce?: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.formsService.createEditableCopy(id, body.newName, body.copyNonce, req.user!);
  }

  @RequirePermission('forms.manage', 'campaigns.manage')
  @Post(':id/assign')
  @ApiOperation({ summary: 'Assign form to campaign and safely ensure dynamic leads_<table>' })
  assignForm(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { campaignId: number },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.formsService.assignFormToCampaign(Number(body.campaignId), id, req.user!);
  }
}
