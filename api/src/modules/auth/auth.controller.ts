import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.types';
import { LoginDto } from './dto/login.dto';
import {
  CompletePasswordResetDto,
  RequestPasswordResetDto,
} from './dto/password-reset.dto';
import { Public } from './public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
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
    const secure = this.config.get('NODE_ENV') === 'production';
    response.cookie('knowlibrary_session', result.sessionToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      expires: result.expiresAt,
      path: '/',
    });
    response.cookie('knowlibrary_csrf', result.csrfToken, {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      expires: result.expiresAt,
      path: '/',
    });
    return { user: result.user, csrfToken: result.csrfToken };
  }

  @ApiCookieAuth()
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
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.auth };
  }

  @Public()
  @Post('password-reset/request')
  requestReset(@Body() input: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(input.email);
  }

  @Public()
  @Post('password-reset/complete')
  async completeReset(@Body() input: CompletePasswordResetDto) {
    await this.authService.completePasswordReset(input.token, input.password);
    return { success: true };
  }
}
