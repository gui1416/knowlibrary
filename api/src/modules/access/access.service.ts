import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  AccessEffect,
  NodePermission,
  PageVisibility,
  PrincipalType,
} from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import type { SessionUserContext } from '../auth/auth.types';
import type { AccessEntryDto } from './dto/access.dto';

export interface EffectiveAccess {
  allowed: boolean;
  permission: NodePermission;
  source: string;
  nodeId: string;
  effect?: AccessEffect;
}

@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async evaluate(
    nodeId: string,
    permission: NodePermission,
    auth?: SessionUserContext,
  ): Promise<EffectiveAccess> {
    const target = await this.prisma.knowledgeNode.findUnique({
      where: { id: nodeId },
    });
    if (!target) throw new NotFoundException('N? n?o encontrado');

    if (auth?.permissions.includes('admin.access')) {
      return {
        allowed: true,
        permission,
        source: 'permiss?o global admin.access',
        nodeId,
        effect: AccessEffect.ALLOW,
      };
    }

    const segments = target.path.split('/').filter(Boolean);
    const paths = segments.map(
      (_segment, index) => '/' + segments.slice(0, index + 1).join('/'),
    );
    const nodes = await this.prisma.knowledgeNode.findMany({
      where: { path: { in: paths } },
      include: { aclEntries: true },
      orderBy: { depth: 'desc' },
    });

    for (const node of nodes) {
      const entries = node.aclEntries.filter((entry) => {
        if (!auth) return false;
        if (
          entry.principalType === PrincipalType.USER &&
          entry.userId === auth.id
        )
          return true;
        if (
          entry.principalType === PrincipalType.ROLE &&
          entry.roleId &&
          auth.roleIds.includes(entry.roleId)
        )
          return true;
        return (
          entry.principalType === PrincipalType.GROUP &&
          Boolean(entry.groupId && auth.groupIds.includes(entry.groupId))
        );
      });
      const applies = (entry: (typeof entries)[number]) =>
        entry.permissions.includes(permission) ||
        entry.permissions.includes(NodePermission.FULL_CONTROL);
      const denied = entries.find(
        (entry) => entry.effect === AccessEffect.DENY && applies(entry),
      );
      if (denied) {
        return {
          allowed: false,
          permission,
          source: node.path,
          nodeId: node.id,
          effect: AccessEffect.DENY,
        };
      }
      const allowed = entries.find(
        (entry) => entry.effect === AccessEffect.ALLOW && applies(entry),
      );
      if (allowed) {
        return {
          allowed: true,
          permission,
          source: node.path,
          nodeId: node.id,
          effect: AccessEffect.ALLOW,
        };
      }
      if (node.aclEntries.some((entry) => entry.breaksInheritance)) break;
    }

    const publicRead =
      permission === NodePermission.READ &&
      target.visibility === PageVisibility.PUBLIC;
    return {
      allowed: publicRead,
      permission,
      source: publicRead ? 'visibilidade p?blica' : 'nega??o padr?o',
      nodeId,
      effect: publicRead ? AccessEffect.ALLOW : AccessEffect.DENY,
    };
  }

  entries(nodeId: string) {
    return this.prisma.accessControlEntry.findMany({
      where: { nodeId },
      orderBy: [{ principalType: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async replaceEntries(
    nodeId: string,
    entries: AccessEntryDto[],
    actorId: string,
  ) {
    if (
      !(await this.prisma.knowledgeNode.findUnique({ where: { id: nodeId } }))
    ) {
      throw new NotFoundException('N? n?o encontrado');
    }
    for (const entry of entries) {
      const principalIds = [entry.userId, entry.roleId, entry.groupId].filter(
        Boolean,
      );
      const expected =
        entry.principalType === PrincipalType.USER
          ? entry.userId
          : entry.principalType === PrincipalType.ROLE
            ? entry.roleId
            : entry.groupId;
      if (!expected || principalIds.length !== 1 || !entry.permissions.length) {
        throw new BadRequestException(
          'Principal ou permiss?es da ACL inv?lidos',
        );
      }
    }
    await this.prisma.$transaction([
      this.prisma.accessControlEntry.deleteMany({ where: { nodeId } }),
      this.prisma.accessControlEntry.createMany({
        data: entries.map((entry) => ({ nodeId, ...entry })),
      }),
    ]);
    await this.audit.record({
      actorId,
      action: 'access.entries.replace',
      resourceType: 'KnowledgeNode',
      resourceId: nodeId,
      after: { entryCount: entries.length },
    });
    return this.entries(nodeId);
  }

  async assert(
    nodeId: string,
    permission: NodePermission,
    auth?: SessionUserContext,
  ): Promise<void> {
    const result = await this.evaluate(nodeId, permission, auth);
    if (!result.allowed) {
      throw new ForbiddenException('Acesso negado ao conte?do');
    }
  }
}
