import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AllowPasswordChangePending } from './allow-password-change-pending.decorator';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.types';
import { LoginDto } from './dto/login.dto';
import {
  ChangePasswordDto,
  CompletePasswordResetDto,
  RequestPasswordResetDto,
} from './dto/password-reset.dto';
import { Public } from './public.decorator';

/**
 * Rotas de credencial usam um limite bem abaixo do global. O contador é por
 * IP, e escritórios inteiros saem atrás de um NAT só — daí a folga: ainda
 * inviabiliza força bruta (600 tentativas/hora não chegam a lugar nenhum) sem
 * derrubar quem simplesmente errou a senha duas vezes.
 */
const CREDENTIAL_THROTTLE = {
  curto: { ttl: 60_000, limit: 10 },
  longo: { ttl: 900_000, limit: 60 },
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(CREDENTIAL_THROTTLE)
  @Post('login')
  async login(
    @Body() input: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(
      input.email,
      input.password,
      request.header('user-agent'),
      request.ip,
    );
    this.setSessionCookies(
      response,
      result.sessionToken,
      result.csrfToken,
      result.expiresAt,
    );
    return { user: result.user, csrfToken: result.csrfToken };
  }

  @ApiCookieAuth()
  @AllowPasswordChangePending()
  @Post('logout')
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(request.sessionId, request.auth.id);
    response.clearCookie('knowlibrary_session', { path: '/' });
    response.clearCookie('knowlibrary_csrf', { path: '/' });
    return { success: true };
  }

  @ApiCookieAuth()
  @AllowPasswordChangePending()
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.auth };
  }

  @ApiCookieAuth()
  @AllowPasswordChangePending()
  @Throttle(CREDENTIAL_THROTTLE)
  @Post('change-password')
  async changePassword(
    @Body() input: ChangePasswordDto,
    @Req() request: AuthenticatedRequest,
  ) {
    await this.authService.changePassword(
      request.auth.id,
      request.sessionId,
      input.currentPassword,
      input.newPassword,
    );
    return { success: true };
  }

  @Public()
  @Throttle(CREDENTIAL_THROTTLE)
  @Post('password-reset/request')
  requestReset(@Body() input: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(input.email);
  }

  @Public()
  @Throttle(CREDENTIAL_THROTTLE)
  @Post('password-reset/complete')
  async completeReset(@Body() input: CompletePasswordResetDto) {
    await this.authService.completePasswordReset(input.token, input.password);
    return { success: true };
  }

  private setSessionCookies(
    response: Response,
    sessionToken: string,
    csrfToken: string,
    expiresAt: Date,
  ) {
    const secure = this.config.get('NODE_ENV') === 'production';
    response.cookie('knowlibrary_session', sessionToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      expires: expiresAt,
      path: '/',
    });
    response.cookie('knowlibrary_csrf', csrfToken, {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      expires: expiresAt,
      path: '/',
    });
  }
}
