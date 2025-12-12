import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  WebSocketServer,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

@WebSocketGateway({ cors: { origin: '*' } })
export class ChatGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly chatService: ChatService) {}

  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @MessageBody('chatId') chatId: number,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`chat_${chatId}`);
  }

  @SubscribeMessage('joinApp')
  handleJoinApp(
    @MessageBody('userId') userId: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`user_${userId}`);
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody()
    payload: {
      chatId: number;
      senderId: string;
      content: string;
    },
  ) {
    const { message, recipientId } = await this.chatService.sendMessage(
      payload.chatId,
      payload.senderId,
      payload.content,
    );

    this.server.to(`chat_${payload.chatId}`).emit('newMessage', message);

    const { count } = await this.chatService.getUnreadCount(recipientId);
    this.server.to(`user_${recipientId}`).emit('unreadCountUpdate', count);
  }

  @SubscribeMessage('markRead')
  async handleMarkRead(
    @MessageBody() payload: { chatId: number; userId: string },
  ) {
    await this.chatService.markAsRead(payload.chatId, payload.userId);

    const { count } = await this.chatService.getUnreadCount(payload.userId);
    this.server.to(`user_${payload.userId}`).emit('unreadCountUpdate', count);

    this.server.to(`chat_${payload.chatId}`).emit('messagesRead', {
      readByUserId: payload.userId,
    });
  }
}
