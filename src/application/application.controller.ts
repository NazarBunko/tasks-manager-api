import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CreateApplicationDto } from './dto/create-application.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import type { Request } from 'express';
import { ApplicationService } from './application.service';

interface RequestWithUser extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@Controller('applications')
@UseGuards(JwtAuthGuard)
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Post()
  async create(@Req() req: RequestWithUser, @Body() dto: CreateApplicationDto) {
    return this.applicationService.create(req.user.id, dto);
  }

  @Get('task/:taskId')
  async findAllByTask(@Param('taskId', ParseIntPipe) taskId: number) {
    return this.applicationService.findAllByTask(taskId);
  }

  @Patch(':id/accept')
  async accept(
    @Req() req: RequestWithUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.applicationService.acceptApplication(id, req.user.id);
  }

  @Patch(':id/reject')
  async reject(
    @Req() req: RequestWithUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.applicationService.rejectApplication(id, req.user.id);
  }
}
