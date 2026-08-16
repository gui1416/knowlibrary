import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';

/** `cookie` é dependência transitiva do express; não a importamos direto. */
function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    return decodeURIComponent(part.slice(separator + 1).trim());
  }
  return undefined;
}

@WebSocketGateway({
  namespace: '/events',
  cors: { origin: true, credentials: true },
})
export class NotificationsGateway implements OnGatewayConnection {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly authService: AuthService) {}

  /**
   * Sem isto o namespace aceitava qualquer conexão e ninguém entrava na sala
   * `user:<id>` — as notificações eram emitidas para uma sala sempre vazia.
   */
  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = readCookie(
        client.handshake.headers.cookie,
        'knowlibrary_session',
      );
      if (!token) throw new Error('sessão ausente');

      const session = await this.authService.validateSession(token);
      await client.join(`user:${session.user.id}`);
      (client.data as { userId?: string }).userId = session.user.id;
    } catch {
      this.logger.debug('Conexão recusada no namespace /events');
      client.disconnect(true);
    }
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to('user:' + userId).emit(event, payload);
  }
}
