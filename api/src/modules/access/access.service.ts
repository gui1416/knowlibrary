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

/** Forma mínima de uma entrada de ACL usada na decisão. */
interface AclEntryShape {
  principalType: PrincipalType;
  userId: string | null;
  roleId: string | null;
  groupId: string | null;
  effect: AccessEffect;
  permissions: NodePermission[];
  breaksInheritance: boolean;
}

/** Nó da cadeia de herança, do mais profundo para o mais raso. */
interface AclChainNode {
  id: string;
  path: string;
  aclEntries: AclEntryShape[];
}

interface AclTarget {
  id: string;
  path: string;
  visibility: PageVisibility;
}

/** Caminhos de todos os ancestrais de `path`, inclusive ele próprio. */
function ancestorPaths(path: string): string[] {
  const segments = path.split('/').filter(Boolean);
  return segments.map(
    (_segment, index) => '/' + segments.slice(0, index + 1).join('/'),
  );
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
      select: { id: true, path: true, visibility: true },
    });
    if (!target) throw new NotFoundException('N? n?o encontrado');

    if (this.isSuperUser(auth)) return this.superUserGrant(permission, nodeId);

    const chain = await this.prisma.knowledgeNode.findMany({
      where: { path: { in: ancestorPaths(target.path) } },
      select: { id: true, path: true, aclEntries: true },
      orderBy: { depth: 'desc' },
    });

    return this.decide(chain, target, permission, auth);
  }

  /**
   * Avalia muitos nós de uma vez. Carrega toda a cadeia de herança numa única
   * consulta e decide em memória — chamar `evaluate` em laço custa duas
   * consultas por nó e degrada exatamente quando o acervo cresce.
   */
  async filterByPermission<T extends AclTarget>(
    nodes: T[],
    permission: NodePermission,
    auth?: SessionUserContext,
  ): Promise<T[]> {
    if (!nodes.length || this.isSuperUser(auth)) return nodes;

    const paths = [
      ...new Set(nodes.flatMap((node) => ancestorPaths(node.path))),
    ];
    const chainNodes = await this.prisma.knowledgeNode.findMany({
      where: { path: { in: paths } },
      select: { id: true, path: true, aclEntries: true },
    });
    const byPath = new Map(chainNodes.map((node) => [node.path, node]));

    return nodes.filter((node) => {
      const chain = ancestorPaths(node.path)
        .reverse()
        .flatMap((path) => byPath.get(path) ?? []);
      return this.decide(chain, node, permission, auth).allowed;
    });
  }

  /**
   * Regra do KL-09: o nó mais profundo prevalece, `DENY` vence `ALLOW` no mesmo
   * nível, `breaksInheritance` interrompe a subida e a ausência de concessão
   * nega — exceto leitura de nó público.
   */
  private decide(
    chain: AclChainNode[],
    target: AclTarget,
    permission: NodePermission,
    auth?: SessionUserContext,
  ): EffectiveAccess {
    for (const node of chain) {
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
      const applies = (entry: AclEntryShape) =>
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
      nodeId: target.id,
      effect: publicRead ? AccessEffect.ALLOW : AccessEffect.DENY,
    };
  }

  private isSuperUser(auth?: SessionUserContext): boolean {
    return Boolean(auth?.permissions.includes('admin.access'));
  }

  private superUserGrant(
    permission: NodePermission,
    nodeId: string,
  ): EffectiveAccess {
    return {
      allowed: true,
      permission,
      source: 'permiss?o global admin.access',
      nodeId,
      effect: AccessEffect.ALLOW,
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
