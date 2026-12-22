import { Module } from '@nestjs/common';
import { ConversionService } from './conversion/conversion.service';
import { SalesHierarchyController } from './hierarchy/sales-hierarchy.controller';
import { SalesHierarchyService } from './hierarchy/sales-hierarchy.service';
import { ProspectsController } from './prospects/prospects.controller';
import { ProspectsService } from './prospects/prospects.service';
import { SalesTargetsController } from './targets/sales-targets.controller';
import { SalesTargetsService } from './targets/sales-targets.service';

@Module({
  controllers: [SalesHierarchyController, ProspectsController, SalesTargetsController],
  providers: [SalesHierarchyService, ProspectsService, ConversionService, SalesTargetsService],
  exports: [SalesHierarchyService, ProspectsService, ConversionService],
})
export class SalesModule {}
