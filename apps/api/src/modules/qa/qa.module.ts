import { Module } from '@nestjs/common';
import { LeadStorageService } from '../leads/lead-storage.service';
import { GeminiQaService } from './gemini-qa.service';
import { GoogleSpeechToTextService } from './google-stt.service';
import { QaController } from './qa.controller';
import { QaRecordingService } from './qa-recording.service';
import { QaService } from './qa.service';

@Module({
  controllers: [QaController],
  providers: [QaService, QaRecordingService, GoogleSpeechToTextService, GeminiQaService, LeadStorageService],
  exports: [QaService, QaRecordingService, GoogleSpeechToTextService, GeminiQaService],
})
export class QaModule {}
