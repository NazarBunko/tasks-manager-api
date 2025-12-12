import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserChats(userId: string) {
    const chats = await this.prisma.chat.findMany({
      where: {
        OR: [{ userOneId: userId }, { userTwoId: userId }],
      },
      include: {
        userOne: { select: { id: true, username: true } },
        userTwo: { select: { id: true, username: true } },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    return chats.map((chat) => {
      const isUserOne = chat.userOneId === userId;
      const otherUser = isUserOne ? chat.userTwo : chat.userOne;

      return {
        id: chat.id,
        user_one_id: chat.userOneId,
        user_two_id: chat.userTwoId,
        last_message_at: chat.lastMessageAt.toISOString(),
        other_username: otherUser?.username || 'Unknown',
      };
    });
  }

  async getMessages(chatId: number) {
    const messages = await this.prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map((msg) => ({
      id: msg.id,
      chat_id: msg.chatId,
      sender_id: msg.senderId,
      content: msg.content,
      created_at: msg.createdAt.toISOString(),
      is_read: msg.isRead,
    }));
  }

  async sendMessage(chatId: number, senderId: string, content: string) {
    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          chatId,
          senderId,
          content,
        },
      }),
      this.prisma.chat.update({
        where: { id: chatId },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    const chat = await this.prisma.chat.findUnique({
      where: { id: chatId },
      select: { userOneId: true, userTwoId: true },
    });

    if (!chat) {
      throw new NotFoundException('Chat not found');
    }

    const recipientId =
      chat.userOneId === senderId ? chat.userTwoId : chat.userOneId;

    return {
      message: {
        id: message.id,
        chat_id: message.chatId,
        sender_id: message.senderId,
        content: message.content,
        created_at: message.createdAt.toISOString(),
        is_read: message.isRead,
      },
      recipientId,
    };
  }

  async startChat(currentUserId: string, recipientEmail: string) {
    const recipient = await this.prisma.user.findUnique({
      where: { email: recipientEmail },
    });

    if (!recipient) {
      throw new NotFoundException('User not found');
    }

    const existingChat = await this.prisma.chat.findFirst({
      where: {
        OR: [
          { userOneId: currentUserId, userTwoId: recipient.id },
          { userOneId: recipient.id, userTwoId: currentUserId },
        ],
      },
    });

    if (existingChat) {
      return { chatId: existingChat.id, username: recipient.username };
    }

    const newChat = await this.prisma.chat.create({
      data: {
        userOneId: currentUserId,
        userTwoId: recipient.id,
      },
    });

    return { chatId: newChat.id, username: recipient.username };
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.message.count({
      where: {
        chat: {
          OR: [{ userOneId: userId }, { userTwoId: userId }],
        },
        senderId: { not: userId },
        isRead: false,
      },
    });
    return { count };
  }

  async markAsRead(chatId: number, userId: string) {
    await this.prisma.message.updateMany({
      where: {
        chatId: chatId,
        senderId: { not: userId },
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });
  }
}
