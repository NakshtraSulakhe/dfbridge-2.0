import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthUser } from '@dfbridge/shared-types';
import { IS_PUBLIC_KEY } from './decorators';
import { AuthRepository } from '../auth/auth.repository';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionId?: number;
  requestId?: string;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly authRepo?: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieToken = req.cookies?.['df_access_token'] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : undefined;

    const token = cookieToken || bearerToken;
    if (!token) {
      throw new UnauthorizedException({
        message: 'Authentication required',
        errorCode: 'AUTH_REQUIRED',
      });
    }

    // Enforce CSRF double-submit token on state-changing cookie-authenticated requests
    const method = (req.method || 'GET').toUpperCase();
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    if (cookieToken && !bearerToken && isMutating) {
      const csrfCookie = req.cookies?.['df_csrf_token'] as string | undefined;
      const csrfHeader = req.headers['x-csrf-token'] as string | undefined;
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        throw new ForbiddenException({
          message: 'Invalid or missing CSRF token',
          errorCode: 'CSRF_INVALID',
        });
      }
    }

    try {
      const secret = process.env.JWT_ACCESS_SECRET || 'change-me-access-secret-min-32-chars';
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        user: AuthUser;
        sessionId?: number;
      }>(token, { secret });
      if (payload.sessionId && this.authRepo) {
        const active = await this.authRepo.isSessionActive(payload.sessionId);
        if (!active) {
          throw new UnauthorizedException({
            message: 'Session has been logged out',
            errorCode: 'SESSION_INVALIDATED',
          });
        }
      }
      req.user = payload.user;
      req.sessionId = payload.sessionId;
      return true;
    } catch {
      throw new UnauthorizedException({
        message: 'Session expired or invalid token',
        errorCode: 'TOKEN_INVALID_OR_EXPIRED',
      });
    }
  }
}
