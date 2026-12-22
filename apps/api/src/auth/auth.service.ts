import { randomBytes } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { PermissionService } from '../access/permission.service';
import { AuthRepository, type DbUserRow } from './auth.repository';
import { canonicalizeIp, isIpAllowedByPolicy } from './ip-policy.util';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly authRepo: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly permissionService: PermissionService,
  ) {}

  private normalizePhpBcrypt(hash: string): string {
    return hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;
  }

  private async toAuthUser(row: DbUserRow): Promise<AuthUser> {
    const canonicalRole = normalizeRole(row.role);
    const permissions = await this.permissionService.getEffectivePermissionsForUser(
      canonicalRole,
      row.client_id,
      row.vendor_id,
    );
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      fullName: row.full_name || row.username,
      role: canonicalRole,
      rawRole: row.role,
      employeeId: row.employee_id,
      department: row.department,
      designation: row.job_title,
      jobTitle: row.job_title,
      clientId: row.client_id,
      vendorId: row.vendor_id,
      profilePic: row.profile_pic,
      permissions,
    };
  }

  private resolveClientIp(
    remoteIp: string,
    xffHeader: string | undefined,
    trustXff: boolean,
  ): string {
    if (trustXff && xffHeader) {
      const first = xffHeader.split(',')[0]?.trim() || '';
      const canon = canonicalizeIp(first);
      if (canon) return canon;
    }
    return canonicalizeIp(remoteIp) || remoteIp || 'unknown';
  }

  async login(
    username: string,
    password: string,
    remoteIp: string,
    xffHeader: string | undefined,
    userAgent: string,
  ) {
    const maxAttempts = Number(process.env.LOGIN_RATE_LIMIT_MAX || 5);
    const windowMin = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MIN || 15);
    const ip = canonicalizeIp(remoteIp) || remoteIp || 'unknown';

    const attempts = await this.authRepo.countRecentLoginAttempts(ip, username, windowMin);
    if (attempts >= maxAttempts) {
      this.logger.warn(`Login blocked for ${username} from ${ip} (${attempts} attempts)`);
      throw new ForbiddenException({
        message: 'Too many failed login attempts. Please try again in 15 minutes.',
        errorCode: 'TOO_MANY_ATTEMPTS',
      });
    }

    const userRow = await this.authRepo.findActiveUserByUsername(username);
    if (!userRow) {
      await this.authRepo.recordFailedLoginAttempt(ip, username);
      throw new UnauthorizedException({
        message: 'Invalid username or password',
        errorCode: 'INVALID_CREDENTIALS',
      });
    }

    if (userRow.is_locked) {
      const lockedUntilMs = userRow.locked_until ? Date.parse(userRow.locked_until) : 0;
      if (lockedUntilMs > 0 && lockedUntilMs < Date.now()) {
        await this.authRepo.unlockExpiredAccount(userRow.id);
      } else {
        throw new ForbiddenException({
          message: 'Account is temporarily locked',
          errorCode: 'ACCOUNT_LOCKED',
        });
      }
    }

    const validPassword = await bcrypt.compare(password, this.normalizePhpBcrypt(userRow.password));
    if (!validPassword) {
      await this.authRepo.recordFailedLoginAttempt(ip, username);
      throw new UnauthorizedException({
        message: 'Invalid username or password',
        errorCode: 'INVALID_CREDENTIALS',
      });
    }

    // IP access policy enforcement (matching legacy PHP rules)
    const ipSettings = await this.authRepo.getIpAccessSettings();
    const effectiveIp = this.resolveClientIp(
      ip,
      xffHeader,
      ipSettings['security.ip_access.trust_xff'] === '1',
    );

    if (ipSettings['security.ip_access.enabled'] === '1') {
      const policy = await this.authRepo.getUserIpPolicy(userRow.id);
      if (policy.mode === 'static') {
        const bypassRoles = (ipSettings['security.ip_access.bypass_roles'] || '')
          .split(/[,\r\n]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const allowLocalBypass = ipSettings['security.ip_access.allow_localhost_bypass'] === '1';
        const isBypassRole = bypassRoles.includes((userRow.role || '').toLowerCase());
        const isLocal = effectiveIp === '127.0.0.1' || effectiveIp === '::1';

        if (!isBypassRole && !(allowLocalBypass && isLocal)) {
          if (policy.allowedIps.length === 0 || !isIpAllowedByPolicy(effectiveIp, policy.allowedIps)) {
            this.logger.warn(`IP restricted login for user ${userRow.id} from ${effectiveIp}`);
            throw new ForbiddenException({
              message: 'Access denied from your current IP address',
              errorCode: 'IP_RESTRICTED',
            });
          }
        }
      }
    }

    await this.authRepo.clearLoginAttempts(ip, username);
    const sessionId = await this.authRepo.createUserSession(userRow.id, effectiveIp, userAgent);
    const authUser = await this.toAuthUser(userRow);

    const tokens = await this.issueTokens(authUser, sessionId);
    this.logger.log(`User ${authUser.username} (${authUser.role}) logged in [session=${sessionId}]`);

    return { user: authUser, sessionId, ...tokens };
  }

  async issueTokens(user: AuthUser, sessionId: number) {
    const idleTimeoutSec = Number(process.env.SESSION_IDLE_TIMEOUT_SEC || 900);
    const accessSecret = process.env.JWT_ACCESS_SECRET || 'change-me-access-secret-min-32-chars';
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'change-me-refresh-secret-min-32-chars';

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, user, sessionId },
      { secret: accessSecret, expiresIn: idleTimeoutSec },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, sessionId, type: 'refresh' },
      { secret: refreshSecret, expiresIn: '7d' },
    );

    const csrfToken = randomBytes(24).toString('hex');
    return { accessToken, refreshToken, csrfToken, expiresInSec: idleTimeoutSec };
  }

  async refresh(refreshToken: string) {
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'change-me-refresh-secret-min-32-chars';
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        sessionId: number;
        type: string;
      }>(refreshToken, { secret: refreshSecret });

      if (payload.type !== 'refresh') {
        throw new UnauthorizedException({ message: 'Invalid token type', errorCode: 'TOKEN_INVALID' });
      }
      if (payload.sessionId > 0) {
        const active = await this.authRepo.isSessionActive(payload.sessionId);
        if (!active) {
          throw new UnauthorizedException({
            message: 'Session has been invalidated',
            errorCode: 'SESSION_INVALIDATED',
          });
        }
      }
      const userRow = await this.authRepo.findActiveUserById(payload.sub);
      if (!userRow) {
        throw new UnauthorizedException({ message: 'User no longer active', errorCode: 'USER_INACTIVE' });
      }
      const authUser = await this.toAuthUser(userRow);
      const tokens = await this.issueTokens(authUser, payload.sessionId || 0);
      return { user: authUser, ...tokens };
    } catch {
      throw new UnauthorizedException({
        message: 'Refresh token expired or invalid',
        errorCode: 'REFRESH_EXPIRED',
      });
    }
  }

  async logout(userId: number, sessionId: number): Promise<void> {
    await this.authRepo.closeUserSession(sessionId, userId);
    this.logger.log(`User ${userId} logged out [session=${sessionId}]`);
  }
}
