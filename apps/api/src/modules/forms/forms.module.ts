import { Module } from '@nestjs/common';
import { DynamicTableService } from './dynamic-table.service';
import { FormsController } from './forms.controller';
import { FormsService } from './forms.service';

@Module({
  controllers: [FormsController],
  providers: [FormsService, DynamicTableService],
  exports: [FormsService, DynamicTableService],
})
export class FormsModule {}
