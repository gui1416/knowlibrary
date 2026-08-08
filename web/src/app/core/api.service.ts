import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  permissions: string[];
  flags: string[];
}

export interface KnowledgeNode {
  id: string;
  parentId?: string;
  kind: 'FOLDER' | 'PAGE';
  title: string;
  path: string;
  summary?: string;
  tags: string[];
  depth: number;
  revision: number;
  visibility: string;
  published?: { publishedAt: string } | null;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = '/api/v1';

  constructor(private readonly http: HttpClient) {}

  login(email: string, password: string) {
    return this.http.post<{ user: SessionUser; csrfToken: string }>(
      this.base + '/auth/login',
      { email, password },
      { withCredentials: true },
    );
  }

  me() {
    return this.http.get<{ user: SessionUser }>(this.base + '/auth/me', {
      withCredentials: true,
    });
  }

  logout() {
    return this.http.post(this.base + '/auth/logout', {}, { withCredentials: true });
  }

  knowledge() {
    return this.http.get<KnowledgeNode[]>(this.base + '/knowledge');
  }

  published(path: string) {
    return this.http.get<any>(this.base + '/pages/published', { params: { path } });
  }

  search(query: string) {
    return this.http.get<any>(this.base + '/search', { params: { q: query } });
  }

  draft(nodeId: string) {
    return this.http.get<any>(this.base + '/pages/' + nodeId + '/draft');
  }

  saveDraft(nodeId: string, html: string, revision: number) {
    return this.http.put<any>(this.base + '/pages/' + nodeId + '/draft', {
      html,
      revision,
    });
  }

  publish(nodeId: string, changeSummary: string) {
    return this.http.post<any>(this.base + '/pages/' + nodeId + '/publish', {
      changeSummary,
    });
  }

  tickets() {
    return this.http.get<any[]>(this.base + '/tickets');
  }

  createTicket(payload: object) {
    return this.http.post<any>(this.base + '/tickets', payload);
  }

  users() {
    return this.http.get<any[]>(this.base + '/users');
  }

  notifications() {
    return this.http.get<any[]>(this.base + '/notifications');
  }

  readNotification(id: string) {
    return this.http.patch(this.base + '/notifications/' + id + '/read', {});
  }

  ask(question: string, conversationId?: string) {
    return this.http.post<any>(this.base + '/ai/ask', {
      question,
      mode: 'LIBRARY',
      conversationId,
    });
  }
  publishedForUser(nodeId: string) {
    return this.http.get<any>(this.base + '/pages/' + nodeId + '/published');
  }
}
