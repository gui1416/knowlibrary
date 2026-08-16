import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_PASSWORD_CHANGE_PENDING_KEY } from './allow-password-change-pending.decorator';
import type { AuthenticatedRequest } from './auth.types';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * Enquanto `mustChangePassword` estiver marcado, a sessão existe mas não
 * autoriza nada além de concluir a troca. Sem este guard a senha temporária
 * vale como senha definitiva por tempo indeterminado.
 */
@Injectable()
export class PasswordChangeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const bypass = this.reflector.getAllAndOverride<boolean>(
      ALLOW_PASSWORD_CHANGE_PENDING_KEY,
      [context.getHandler(), context.getClass()],
    );
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (bypass || isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.auth?.mustChangePassword) {
      throw new ForbiddenException(
        'É necessário definir uma nova senha antes de continuar',
      );
    }
    return true;
  }
}
