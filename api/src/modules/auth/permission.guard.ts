import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './auth.types';
import { REQUIRED_PERMISSIONS_KEY } from './require-permissions.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (!required.length) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const permissions = new Set(request.auth?.permissions ?? []);
    if (
      permissions.has('admin.access') ||
      required.every((permission) => permissions.has(permission))
    ) {
      return true;
    }
    throw new ForbiddenException('Permiss?o insuficiente');
  }
}
