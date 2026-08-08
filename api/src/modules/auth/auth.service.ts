import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
import { AccountStatus } from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import type { SessionUserContext } from './auth.types';

const authorizationInclude = {
  roles: {
    include: {
      role: {
        include: {
          permissions: { include: { permission: true } },
        },
      },
    },
  },
  groups: true,
  flags: true,
} as const;

@Injectable()
export class AuthService {
  private readonly sessionSecret: string;
  private readonly csrfSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {
    this.sessionSecret = config.getOrThrow('SESSION_SECRET');
    this.csrfSecret = config.getOrThrow('CSRF_SECRET');
  }

  async login(
    email: string,
    password: string,
    userAgent?: string,
    ipAddress?: string,
  ) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: authorizationInclude,
    });

    if (!user?.passwordHash) {
      throw new UnauthorizedException('Credenciais inv?lidas');
    }

    if (
      user.status === AccountStatus.DISABLED ||
      user.status === AccountStatus.DELETED
    ) {
      throw new ForbiddenException('Conta indispon?vel');
    }

    if (
      user.status === AccountStatus.LOCKED &&
      user.lockedUntil &&
      user.lockedUntil > new Date()
    ) {
      throw new ForbiddenException('Conta temporariamente bloqueada');
    }

    if (!(await argon2.verify(user.passwordHash, password))) {
      const attempts = user.failedLoginAttempts + 1;
      const lock = attempts >= 5;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: lock ? 0 : attempts,
          status: lock ? AccountStatus.LOCKED : user.status,
          lockedUntil: lock ? new Date(Date.now() + 15 * 60_000) : null,
        },
      });
      await this.audit.record({
        actorId: user.id,
        action: 'auth.login.failed',
        resourceType: 'User',
        resourceId: user.id,
        result: 'FAILURE',
        ipAddress,
        userAgent,
      });
      throw new UnauthorizedException('Credenciais inv?lidas');
    }

    const sessionToken = randomBytes(32).toString('base64url');
    const csrfToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);

    const session = await this.prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          status:
            user.status === AccountStatus.LOCKED
              ? AccountStatus.ACTIVE
              : user.status,
          lastLoginAt: new Date(),
          lastSeenAt: new Date(),
        },
      });
      return transaction.userSession.create({
        data: {
          userId: user.id,
          tokenHash: this.hashSession(sessionToken),
          csrfHash: this.hashCsrf(csrfToken),
          userAgent,
          ipAddress,
          expiresAt,
        },
      });
    });

    await this.audit.record({
      actorId: user.id,
      action: 'auth.login',
      resourceType: 'UserSession',
      resourceId: session.id,
      ipAddress,
      userAgent,
    });

    return {
      sessionToken,
      csrfToken,
      expiresAt,
      user: this.toContext(user),
    };
  }

  async logout(sessionId: string, actorId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId: actorId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      actorId,
      action: 'auth.logout',
      resourceType: 'UserSession',
      resourceId: sessionId,
    });
  }

  async validateSession(token: string) {
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash: this.hashSession(token) },
      include: { user: { include: authorizationInclude } },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      (session.user.status !== AccountStatus.ACTIVE &&
        session.user.status !== AccountStatus.PASSWORD_RESET_REQUIRED)
    ) {
      throw new UnauthorizedException('Sess?o inv?lida ou expirada');
    }

    const now = new Date();
    if (now.getTime() - session.lastActivityAt.getTime() > 60_000) {
      void this.prisma.userSession.update({
        where: { id: session.id },
        data: { lastActivityAt: now },
      });
      void this.prisma.user.update({
        where: { id: session.userId },
        data: { lastSeenAt: now },
      });
    }

    return {
      sessionId: session.id,
      csrfHash: session.csrfHash,
      user: this.toContext(session.user),
    };
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user || user.status === AccountStatus.DELETED) {
      return { accepted: true };
    }

    const token = randomBytes(32).toString('base64url');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashSession(token),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'auth.password_reset.requested',
      resourceType: 'User',
      resourceId: user.id,
    });

    return {
      accepted: true,
      ...(this.config.get('NODE_ENV') === 'production'
        ? {}
        : { developmentToken: token }),
    };
  }

  async completePasswordReset(token: string, password: string): Promise<void> {
    const reset = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: this.hashSession(token) },
    });
    if (!reset || reset.usedAt || reset.expiresAt <= new Date()) {
      throw new UnauthorizedException('Token inv?lido ou expirado');
    }

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: reset.userId },
        data: {
          passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
          status: AccountStatus.ACTIVE,
          mustChangePassword: false,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.userSession.updateMany({
        where: { userId: reset.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  hashCsrf(value: string): string {
    return createHash('sha256')
      .update(this.csrfSecret)
      .update(value)
      .digest('hex');
  }

  private hashSession(value: string): string {
    return createHash('sha256')
      .update(this.sessionSecret)
      .update(value)
      .digest('hex');
  }

  private toContext(user: {
    id: string;
    email: string;
    displayName: string;
    status: AccountStatus;
    roles: Array<{
      roleId: string;
      role: {
        name: string;
        permissions: Array<{ permission: { key: string } }>;
      };
    }>;
    groups: Array<{ groupId: string }>;
    flags: Array<{ type: string; expiresAt: Date | null }>;
  }): SessionUserContext {
    const now = new Date();
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      roles: user.roles.map((entry) => entry.role.name),
      roleIds: user.roles.map((entry) => entry.roleId),
      groupIds: user.groups.map((entry) => entry.groupId),
      permissions: [
        ...new Set(
          user.roles.flatMap((entry) =>
            entry.role.permissions.map((item) => item.permission.key),
          ),
        ),
      ],
      flags: user.flags
        .filter((flag) => !flag.expiresAt || flag.expiresAt > now)
        .map((flag) => flag.type),
    };
  }
}
