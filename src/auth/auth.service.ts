import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { RegisterRequest } from './dto/register.dto';
import { hash, verify } from 'argon2';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload } from './interfaces/jwt.interface';
import type { Response, Request } from 'express';
import { isDev } from 'src/utils/is-dev.util';
import { User } from '@prisma/client';
import { LoginRequest } from './dto/login.dto.';

@Injectable()
export class AuthService {
  private readonly JWT_ACCESS_TOKEN_TTL: string;
  private readonly JWT_REFRESH_TOKEN_TTL: string;
  private readonly COOKIE_DOMEIN: string;

  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.JWT_ACCESS_TOKEN_TTL = configService.getOrThrow<string>(
      'JWT_ACCESS_TOKEN_TTL',
    );
    this.JWT_REFRESH_TOKEN_TTL = configService.getOrThrow<string>(
      'JWT_REFRESH_TOKEN_TTL',
    );
    this.COOKIE_DOMEIN = configService.getOrThrow<string>('COOKIE_DOMEIN');
  }

  async register(res: Response, dto: RegisterRequest) {
    const { username, email, password, role } = dto;

    const existUser = await this.prismaService.user.findUnique({
      where: {
        email,
      },
    });

    if (existUser) {
      throw new ConflictException('Email conflict, please choose another one');
    }

    const user = await this.prismaService.user.create({
      data: {
        username,
        email,
        password: await hash(password),
        role,
      },
    });

    return this.auth(res, user);
  }

  async login(res: Response, dto: LoginRequest) {
    const { email, password } = dto;

    const user = await this.prismaService.user.findUnique({
      where: {
        email,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'Current email is not registered in our system',
      );
    }

    const isValidPassword = await verify(user.password, password);

    if (!isValidPassword) {
      throw new NotFoundException(
        'Current email is not registered in our system',
      );
    }

    return this.auth(res, user);
  }

  async logout(res: Response) {
    this.setCookies(res, '', new Date(0));
  }

  async refresh(req: Request, res: Response) {
    const refreshToken = req.cookies['refreshToken'];

    if (!refreshToken) {
      throw new UnauthorizedException('RefreshToken not found');
    }

    try {
      const payload = await this.jwtService.verifyAsync(refreshToken);

      const user = await this.prismaService.user.findUnique({
        where: {
          id: payload.id,
        },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return this.auth(res, user);
    } catch (e) {
      throw new UnauthorizedException('Invalid token');
    }
  }

  private auth(res: Response, user: User) {
    const { accessToken, refreshToken } = this.generateTokens(user.id);

    const expiresIn = new Date();
    expiresIn.setTime(
      expiresIn.getTime() + Number(this.JWT_REFRESH_TOKEN_TTL) * 1000,
    );

    this.setCookies(res, refreshToken, expiresIn);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        unread_messages_count: user.unreadMessagesCount,
        rating_array: user.ratingArray,
        average_rating: user.averageRating,
      },
    };
  }

  private generateTokens(id: string) {
    const payload: JwtPayload = { id };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: Number(this.JWT_ACCESS_TOKEN_TTL),
    });

    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: Number(this.JWT_REFRESH_TOKEN_TTL),
    });

    return { accessToken, refreshToken };
  }

  private setCookies(res: Response, value: string, expiresIn: Date) {
    res.cookie('refreshToken', value, {
      httpOnly: true,
      domain: this.COOKIE_DOMEIN,
      expires: expiresIn,
      secure: !isDev(this.configService),
      sameSite: 'lax',
    });
  }
}
