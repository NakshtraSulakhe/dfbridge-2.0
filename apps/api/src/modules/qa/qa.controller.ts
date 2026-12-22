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
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import { GeminiQaService } from './gemini-qa.service';
import { GoogleSpeechToTextService } from './google-stt.service';
import { QaRecordingService } from './qa-recording.service';
import { QaService } from './qa.service';

const assignQaZ = z.object({
  campaignId: z.coerce.number().int().positive(),
  userId: z.coerce.number().int().positive(),
});

const createRequestZ = z.object({
  message: z.string().trim().min(3).max(1000),
});

const resolveRequestZ = z.object({
  status: z.enum(['Approved', 'Rejected']),
});

const createTranscriptZ = z.object({
  recording_id: z.coerce.number().int().positive(),
  speaker: z.string().trim().min(1).max(12),
  start_sec: z.coerce.number().min(0),
  end_sec: z.coerce.number().min(0),
  transcript_text: z.string().trim().min(1).max(10000),
  confidence: z.coerce.number().min(0).max(1).nullable().optional(),
  qa_comment: z.string().trim().max(5000).nullable().optional(),
});

const updateTranscriptZ = z.object({
  transcript_text: z.string().trim().min(1).max(10000).optional(),
  qa_comment: z.string().trim().max(5000).nullable().optional(),
});

const formatTranscriptZ = z.object({
  raw_text: z.string().trim().min(1).max(50000),
});

const analyzeTranscriptZ = z.object({
  recording_id: z.coerce.number().int().positive(),
  transcript_text: z.string().trim().min(1).max(50000),
});

@ApiTags('QA Management')
@Controller('qa')
export class QaController {
  constructor(
    private readonly qaService: QaService,
    private readonly qaRecordingService: QaRecordingService,
    private readonly googleSttService: GoogleSpeechToTextService,
    private readonly geminiQaService: GeminiQaService,
  ) {}

  @RequirePermission('qa.access', 'qa.dashboard.page')
  @Get('dashboard')
  @ApiOperation({ summary: 'Get role- and campaign-scoped QA dashboard metrics' })
  getDashboard(
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.qaService.getDashboard(req.user!, {
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      dateFrom,
      dateTo,
    });
  }

  @RequirePermission('qa.access', 'qa.audit.page')
  @Get('pending')
  @ApiOperation({ summary: 'Get pending QA audit queue with legacy eligibility and filters' })
  getPendingQueue(
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('qa_status') qaStatus: string | undefined,
    @Query('client_delivery_status') clientDeliveryStatus: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('search') search: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Query('sort_by') sortBy: string | undefined,
    @Query('sort_dir') sortDir: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.qaService.getPendingQueue(req.user!, {
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      qaStatus,
      clientDeliveryStatus,
      dateFrom,
      dateTo,
      search,
      page: pageRaw ? Number(pageRaw) : 1,
      perPage: perPageRaw ? Number(perPageRaw) : 25,
      sortBy,
      sortDir: sortDir === 'asc' ? 'asc' : 'desc',
    });
  }

  @RequirePermission('qa.assignments', 'qa.access')
  @Get('assignments')
  @ApiOperation({ summary: 'List QA campaign assignments, campaigns, and assignable QA users' })
  listAssignments(@Req() req: AuthenticatedRequest) {
    return this.qaService.listAssignments(req.user!);
  }

  @RequirePermission('qa.assignments')
  @Post('assignments')
  @ApiOperation({ summary: 'Assign a QA user to a campaign' })
  assignQaUser(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = assignQaZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.qaService.assignQaUser(
      parsed.data.campaignId,
      parsed.data.userId,
      req.user!,
      req.ip,
    );
  }

  @RequirePermission('qa.assignments')
  @Delete('assignments/:id')
  @ApiOperation({ summary: 'Remove a QA campaign assignment' })
  removeAssignment(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.qaService.removeAssignment(id, req.user!, req.ip);
  }

  @RequirePermission('qa.access', 'qa.assignments')
  @Get('assignment-requests')
  @ApiOperation({ summary: 'List QA assignment requests' })
  listAssignmentRequests(@Req() req: AuthenticatedRequest) {
    return this.qaService.listAssignmentRequests(req.user!);
  }

  @RequirePermission('qa.access')
  @Post('assignment-requests')
  @ApiOperation({ summary: 'Submit a new QA campaign assignment request' })
  createAssignmentRequest(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = createRequestZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.qaService.createAssignmentRequest(parsed.data.message, req.user!);
  }

  @RequirePermission('qa.assignments')
  @Patch('assignment-requests/:id')
  @ApiOperation({ summary: 'Approve or reject a QA assignment request' })
  resolveAssignmentRequest(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = resolveRequestZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.qaService.resolveAssignmentRequest(id, parsed.data.status, req.user!);
  }

  @RequirePermission('qa.access')
  @Get('leads/:leadId/transcripts')
  @ApiOperation({ summary: 'Get recordings, transcripts, and QA analysis for a lead' })
  getLeadTranscripts(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.qaRecordingService.getLeadRecordingsAndTranscripts(req.user!, leadId);
  }

  @RequirePermission('qa.access')
  @Get('leads/:leadId/recordings/:recordingId/stream')
  @ApiOperation({ summary: 'Stream lead audio recording with HTTP Range support' })
  async streamLeadRecording(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('recordingId', ParseIntPipe) recordingId: number,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const rangeHeader = req.headers.range;
    await this.qaRecordingService.streamRecording(req.user!, leadId, recordingId, rangeHeader, res);
  }

  @RequirePermission('qa.access')
  @Post('leads/:leadId/transcripts')
  @ApiOperation({ summary: 'Create a manual transcript segment for a lead recording' })
  createTranscriptSegment(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = createTranscriptZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.qaRecordingService.createTranscriptSegment(req.user!, leadId, parsed.data);
  }

  @RequirePermission('qa.access')
  @Patch('leads/:leadId/transcripts/:segmentId')
  @ApiOperation({ summary: 'Update transcript text or QA comment on a transcript segment' })
  updateTranscriptSegment(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('segmentId', ParseIntPipe) segmentId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = updateTranscriptZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.qaRecordingService.updateTranscriptSegment(req.user!, leadId, segmentId, parsed.data);
  }

  @RequirePermission('qa.access')
  @Get('ai/config')
  @ApiOperation({ summary: 'Get independent Google STT and Gemini AI configuration statuses' })
  async getAiConfigStatus() {
    const [speechToText, gemini] = await Promise.all([
      Promise.resolve(this.googleSttService.getSttConfigStatus()),
      this.geminiQaService.getAiConfigStatus(),
    ]);
    return {
      speechToText,
      gemini,
      configured: speechToText.configured || gemini.configured,
    };
  }

  @RequirePermission('qa.access')
  @Get('ai/test-stt')
  @ApiOperation({ summary: 'Safe Google STT configuration/connection check' })
  testSttConnection() {
    return this.googleSttService.testConnection();
  }

  @RequirePermission('qa.access')
  @Get('ai/test-gemini')
  @ApiOperation({ summary: 'Safe Gemini configuration/connection check' })
  testGeminiConnection() {
    return this.geminiQaService.testConnection();
  }

  @RequirePermission('qa.access')
  @Post('leads/:leadId/recordings/:recordingId/transcribe')
  @ApiOperation({ summary: 'Request Google Cloud Speech-to-Text transcription for a lead recording' })
  transcribeRecording(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('recordingId', ParseIntPipe) recordingId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.googleSttService.transcribeRecording(req.user!, leadId, recordingId);
  }

  @RequirePermission('qa.access')
  @Post('leads/:leadId/transcripts/format')
  @ApiOperation({ summary: 'Apply TranscriptRuleEngine and Gemini formatting to raw transcript text' })
  formatTranscript(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = formatTranscriptZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.geminiQaService.formatTranscript(req.user!, leadId, parsed.data.raw_text);
  }

  @RequirePermission('qa.access')
  @Post('leads/:leadId/transcripts/analyze')
  @ApiOperation({ summary: 'Generate structured Gemini AI QA analysis for a transcript' })
  analyzeTranscript(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = analyzeTranscriptZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.geminiQaService.analyzeTranscript(
      req.user!,
      leadId,
      parsed.data.recording_id,
      parsed.data.transcript_text,
    );
  }
}
