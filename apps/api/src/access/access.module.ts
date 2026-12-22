import { Global, Module } from '@nestjs/common';
import { AccessController } from './access.controller';
import { PermissionService } from './permission.service';

@Global()
@Module({
  controllers: [AccessController],
  providers: [PermissionService],
  exports: [PermissionService],
})
export class AccessModule {}
