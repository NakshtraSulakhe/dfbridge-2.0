import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { loginSchema } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../guards/auth.guard';
import { Public } from '../guards/decorators';
import { AuthService } from './auth.service';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
    csrfToken: string,
    expiresInSec: number,
  ) {
    const secure = process.env.COOKIE_SECURE === 'true';
    res.cookie('df_access_token', accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: expiresInSec * 1000,
      path: '/',
    });
    res.cookie('df_refresh_token', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth',
    });
    res.cookie('df_csrf_token', csrfToken, {
      httpOnly: false, // readable by frontend JS for X-CSRF-Token header
      sameSite: 'lax',
      secure,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'Issue a CSRF token cookie for browser clients' })
  getCsrf(@Res({ passthrough: true }) res: Response) {
    const csrfToken = randomBytes(24).toString('hex');
    res.cookie('df_csrf_token', csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.COOKIE_SECURE === 'true',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
    return { csrfToken };
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user and set HTTP-only session cookies' })
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.errors.map((e) => e.message).join('; '),
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const remoteIp = req.ip || req.socket.remoteAddress || 'unknown';
    const xff = req.headers['x-forwarded-for'];
    const xffStr = Array.isArray(xff) ? xff[0] : xff;
    const ua = String(req.headers['user-agent'] || '');

    const result = await this.authService.login(
      parsed.data.username,
      parsed.data.password,
      remoteIp,
      xffStr,
      ua,
    );

    this.setAuthCookies(
      res,
      result.accessToken,
      result.refreshToken,
      result.csrfToken,
      result.expiresInSec,
    );

    return {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresInSec: result.expiresInSec,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using HTTP-only refresh cookie' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.['df_refresh_token'] as string | undefined;
    if (!refreshToken) {
      throw new UnauthorizedException({
        message: 'Refresh token missing',
        errorCode: 'REFRESH_MISSING',
      });
    }
    const result = await this.authService.refresh(refreshToken);
    this.setAuthCookies(
      res,
      result.accessToken,
      result.refreshToken,
      result.csrfToken,
      result.expiresInSec,
    );
    return {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresInSec: result.expiresInSec,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log out current user and clear session cookies' })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.user) {
      await this.authService.logout(req.user.id, req.sessionId || 0);
    }
    res.clearCookie('df_access_token', { path: '/' });
    res.clearCookie('df_refresh_token', { path: '/api/v1/auth' });
    res.clearCookie('df_csrf_token', { path: '/' });
    return { loggedOut: true };
  }

  @Get('me')
  @ApiOperation({ summary: 'Get currently authenticated user profile and effective permissions' })
  me(@Req() req: AuthenticatedRequest) {
    return { user: req.user };
  }
}
