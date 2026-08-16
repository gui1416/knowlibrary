import type { Request } from 'express';

export interface SessionUserContext {
  id: string;
  email: string;
  displayName: string;
  status: string;
  mustChangePassword: boolean;
  roles: string[];
  roleIds: string[];
  groupIds: string[];
  permissions: string[];
  flags: string[];
}

export interface AuthenticatedRequest extends Request {
  requestId?: string;
  sessionId: string;
  csrfHash: string;
  auth: SessionUserContext;
}
