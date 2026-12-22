import { Module } from '@nestjs/common';
import { CampaignDeliveryService } from './campaign-delivery.service';
import { CampaignsController } from './campaigns.controller';
import { CampaignsService } from './campaigns.service';

@Module({
  controllers: [CampaignsController],
  providers: [CampaignsService, CampaignDeliveryService],
  exports: [CampaignsService, CampaignDeliveryService],
})
export class CampaignsModule {}
