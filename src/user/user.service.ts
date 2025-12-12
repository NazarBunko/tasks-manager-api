import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { hash, verify } from 'argon2';
import { ChangePasswordDto } from './dto/change-password.dto';
import { RateUserDto } from './dto/rate-user.dto';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) throw new NotFoundException('User not found');

    const { password, ...result } = user;
    return result;
  }

  async updateProfile(id: string, dto: UpdateUserDto) {
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...dto,
      },
    });

    const { password, ...result } = user;
    return result;
  }

  async changePassword(id: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) throw new NotFoundException('User not found');

    const isValid = await verify(user.password, dto.oldPassword);

    if (!isValid) {
      throw new BadRequestException('Invalid old password');
    }

    const newHash = await hash(dto.newPassword);

    await this.prisma.user.update({
      where: { id },
      data: {
        password: newHash,
      },
    });

    return { message: 'Password updated successfully' };
  }

  async rateUser(userId: string, dto: RateUserDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) throw new NotFoundException('User not found');

    const currentRatings = user.ratingArray || [];
    const newRatings = [...currentRatings, dto.rating];

    const total = newRatings.reduce((acc, curr) => acc + curr, 0);
    const average = total / newRatings.length;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ratingArray: newRatings,
        averageRating: average,
      },
    });

    return { success: true, averageRating: average };
  }
}
