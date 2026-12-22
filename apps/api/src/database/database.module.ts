import { Global, Module, type OnModuleDestroy } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { loadDatabaseConfig } from './database.config';
import { DatabaseService } from './database.service';

@Global()
@Module({
  providers: [
    {
      provide: 'MYSQL_POOL',
      useFactory: () => getPool(loadDatabaseConfig()),
    },
    DatabaseService,
  ],
  exports: ['MYSQL_POOL', DatabaseService],
})
export class DatabaseModule implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await closePool();
  }
}
