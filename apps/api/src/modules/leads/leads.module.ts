import { Module } from '@nestjs/common';
import { FormsModule } from '../forms/forms.module';
import { LeadStorageService } from './lead-storage.service';
import { LeadsBulkService } from './leads-bulk.service';
import { LeadsDuplicatesService } from './leads-duplicates.service';
import { LeadsEntryService } from './leads-entry.service';
import { LeadsExportService } from './leads-export.service';
import {
  LeadsExternalController,
  LeadsWebhooksController,
} from './leads-external.controller';
import { LeadsExternalService } from './leads-external.service';
import { LeadsMyService } from './leads-my.service';
import { LeadsPurgeService } from './leads-purge.service';
import { LeadsController } from './leads.controller';

@Module({
  imports: [FormsModule],
  controllers: [LeadsController, LeadsWebhooksController, LeadsExternalController],
  providers: [
    LeadStorageService,
    LeadsEntryService,
    LeadsMyService,
    LeadsDuplicatesService,
    LeadsBulkService,
    LeadsExportService,
    LeadsExternalService,
    LeadsPurgeService,
  ],
  exports: [
    LeadStorageService,
    LeadsEntryService,
    LeadsMyService,
    LeadsDuplicatesService,
    LeadsBulkService,
    LeadsExportService,
    LeadsExternalService,
    LeadsPurgeService,
  ],
})
export class LeadsModule {}
