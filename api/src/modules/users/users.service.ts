import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
import { AccountStatus } from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        lastLoginAt: true,
        lastSeenAt: true,
        createdAt: true,
        roles: { select: { role: { select: { id: true, name: true } } } },
        groups: { select: { group: { select: { id: true, name: true } } } },
        flags: { select: { type: true, expiresAt: true } },
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          select: {
            id: true,
            userAgent: true,
            ipAddress: true,
            createdAt: true,
            lastActivityAt: true,
          },
        },
      },
      orderBy: { displayName: 'asc' },
    });
  }

  async create(input: CreateUserDto, actorId: string) {
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('E-mail j? cadastrado');
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        displayName: input.displayName.trim(),
        passwordHash: input.temporaryPassword
          ? await argon2.hash(input.temporaryPassword, {
              type: argon2.argon2id,
            })
          : null,
        status:
          input.status ??
          (input.temporaryPassword
            ? AccountStatus.PASSWORD_RESET_REQUIRED
            : AccountStatus.INVITED),
        mustChangePassword: Boolean(input.temporaryPassword),
        roles: {
          create: (input.roleIds ?? []).map((roleId) => ({ roleId })),
        },
        groups: {
          create: (input.groupIds ?? []).map((groupId) => ({ groupId })),
        },
        flags: {
          create: (input.flags ?? []).map((type) => ({ type })),
        },
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        createdAt: true,
      },
    });

    await this.audit.record({
      actorId,
      action: 'user.create',
      resourceType: 'User',
      resourceId: user.id,
      after: user,
    });
    return user;
  }

  async updateStatus(id: string, status: AccountStatus, actorId: string) {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Usu?rio n?o encontrado');

    const deleted = status === AccountStatus.DELETED;
    const user = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.user.update({
        where: { id },
        data: {
          status,
          deletedAt: deleted ? new Date() : null,
          lockedUntil: null,
          failedLoginAttempts: 0,
        },
      });
      if (
        status === AccountStatus.DISABLED ||
        status === AccountStatus.DELETED ||
        status === AccountStatus.LOCKED
      ) {
        await transaction.userSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return updated;
    });

    await this.audit.record({
      actorId,
      action: 'user.status.update',
      resourceType: 'User',
      resourceId: id,
      before: { status: current.status },
      after: { status: user.status },
    });
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
    };
  }

  async revokeSessions(id: string, actorId: string) {
    if (!(await this.prisma.user.findUnique({ where: { id } }))) {
      throw new NotFoundException('Usu?rio n?o encontrado');
    }
    const result = await this.prisma.userSession.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      actorId,
      action: 'user.sessions.revoke',
      resourceType: 'User',
      resourceId: id,
      metadata: { count: result.count },
    });
    return result;
  }

  listRolesAndGroups() {
    return Promise.all([
      this.prisma.role.findMany({
        include: { permissions: { include: { permission: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.group.findMany({
        include: { _count: { select: { members: true } } },
        orderBy: { name: 'asc' },
      }),
    ]).then(([roles, groups]) => ({ roles, groups }));
  }
}
