export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
}

export interface PageInfo {
  cursor?: string;
  hasNextPage: boolean;
}

export interface CursorPage<T> {
  items: T[];
  pageInfo: PageInfo;
}

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: string[];
  permissions: string[];
  flags: string[];
}

export interface KnowledgeTreeNode {
  id: string;
  parentId: string | null;
  kind: 'FOLDER' | 'PAGE';
  title: string;
  slug: string;
  path: string;
  visibility: 'PUBLIC' | 'PRIVATE' | 'HIDDEN';
  position: number;
  depth: number;
  state?: string;
  flags?: string[];
  children?: KnowledgeTreeNode[];
}

export interface PublishedPage {
  id: string;
  title: string;
  path: string;
  summary?: string | null;
  html: string;
  version: number;
  updatedAt: string;
  flags: string[];
}

export interface SearchResult {
  id: string;
  title: string;
  path: string;
  summary?: string | null;
  snippet: string;
  score: number;
}

export interface TicketSummary {
  id: string;
  number: number;
  subject: string;
  type: string;
  state: string;
  priority: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: unknown;
  readAt?: string | null;
  createdAt: string;
}

export interface AssistantAnswer {
  conversationId: string;
  answer: string;
  sources: Array<{ nodeId: string; title: string; path: string }>;
}
