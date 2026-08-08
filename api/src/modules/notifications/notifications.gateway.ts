import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({
  namespace: '/events',
  cors: { origin: true, credentials: true },
})
export class NotificationsGateway {
  @WebSocketServer()
  server!: Server;

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to('user:' + userId).emit(event, payload);
  }
}
