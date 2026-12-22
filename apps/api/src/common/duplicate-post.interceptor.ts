import { createHash } from 'node:crypto';
import {
  type CallHandler,
  ConflictException,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import type { AuthenticatedRequest } from '../guards/auth.guard';

/**
 * Preserves the legacy PHP 15-second duplicate POST submission guard
 * (includes/auth.php lines 105-166) for authenticated state-changing POSTs.
 */
@Injectable()
export class DuplicatePostInterceptor implements NestInterceptor {
  private readonly recentPosts = new Map<string, number>();
  private readonly windowMs = 15_000;

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const method = (req.method || 'GET').toUpperCase();
    const userId = req.user?.id;
    const isAuthPath = (req.url || '').includes('/auth/');

    if (method === 'POST' && userId && !isAuthPath) {
      const now = Date.now();
      for (const [k, ts] of this.recentPosts.entries()) {
        if (now - ts > 600_000) this.recentPosts.delete(k);
      }

      const idempotencyKey = req.headers['idempotency-key'];
      const hashInput = idempotencyKey
        ? `${userId}:${String(idempotencyKey)}`
        : JSON.stringify({ u: userId, uri: req.url, body: req.body ?? {} });
      const hash = createHash('sha256').update(hashInput).digest('hex');

      const prevTs = this.recentPosts.get(hash);
      if (prevTs !== undefined && now - prevTs < this.windowMs) {
        throw new ConflictException({
          message: 'Duplicate submission detected. Please wait a moment before retrying.',
          errorCode: 'DUPLICATE_SUBMISSION',
        });
      }
      this.recentPosts.set(hash, now);
    }

    return next.handle();
  }
}
