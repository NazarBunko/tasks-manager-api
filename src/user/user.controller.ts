import {
  Body,
  Controller,
  Get,
  Patch,
  Put,
  Post,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserService } from './user.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { RateUserDto } from './dto/rate-user.dto';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { ChangePasswordDto } from './dto/change-password.dto';

interface RequestWithUser extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  async getMe(@Req() req: RequestWithUser) {
    return this.userService.getProfile(req.user.id);
  }

  @Patch('profile')
  async updateProfile(@Req() req: RequestWithUser, @Body() dto: UpdateUserDto) {
    return this.userService.updateProfile(req.user.id, dto);
  }

  @Patch('role')
  async updateRole(
    @Req() req: RequestWithUser,
    @Body() body: { role: string },
  ) {
    return this.userService.updateProfile(req.user.id, { role: body.role });
  }

  @Put('password')
  async changePassword(
    @Req() req: RequestWithUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.userService.changePassword(req.user.id, dto);
  }

  @Post(':id/rate')
  async rateUser(@Param('id') id: string, @Body() dto: RateUserDto) {
    return this.userService.rateUser(id, dto);
  }
}
