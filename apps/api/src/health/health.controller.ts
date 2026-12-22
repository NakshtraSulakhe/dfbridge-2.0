import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import { Public } from '../guards/decorators';
import { QueuesService } from '../queues/queues.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly queuesService: QueuesService,
    private readonly databaseService: DatabaseService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness check' })
  liveness() {
    return {
      status: 'ok',
      service: 'demandflow-bridge-api',
      version: '2.0.0',
      uptimeSec: Math.round(process.uptime()),
    };
  }

  @Public()
  @Get('database')
  @ApiOperation({ summary: 'MySQL database connectivity check' })
  async databaseHealth() {
    const db = await this.databaseService.checkHealth();
    if (!db.ok) {
      throw new ServiceUnavailableException({
        message: 'MySQL database is unavailable',
        errorCode: 'DATABASE_UNAVAILABLE',
        ...db,
      });
    }
    return db;
  }

  @Public()
  @Get('redis')
  @ApiOperation({ summary: 'Redis connectivity check' })
  async redisHealth() {
    const redis = await this.queuesService.checkRedisHealth();
    if (!redis.ok) {
      throw new ServiceUnavailableException({
        message: 'Redis is unavailable',
        errorCode: 'REDIS_UNAVAILABLE',
        ...redis,
      });
    }
    return redis;
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Combined readiness check (MySQL + Redis)' })
  async readiness() {
    const [db, redis] = await Promise.all([
      this.databaseService.checkHealth(),
      this.queuesService.checkRedisHealth(),
    ]);

    const ready = db.ok && redis.ok;
    const payload = {
      status: ready ? 'ready' : 'degraded',
      mysql: db,
      redis,
    };

    if (!ready) {
      throw new ServiceUnavailableException({
        message: 'One or more dependencies are not ready',
        errorCode: 'DEPENDENCY_UNAVAILABLE',
        ...payload,
      });
    }
    return payload;
  }
}
