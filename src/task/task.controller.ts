import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto, TaskStatus } from './dto/update-task.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import type { Request } from 'express';
import { TaskService } from './task.service';

interface RequestWithUser extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  @Post()
  async create(
    @Req() req: RequestWithUser,
    @Body() createTaskDto: CreateTaskDto,
  ) {
    return this.taskService.create(req.user.id, createTaskDto);
  }

  @Get('search')
  async search(@Query('q') query: string) {
    return this.taskService.findAll(undefined, query);
  }

  @Get()
  async findAll(
    @Query('status') status?: TaskStatus | 'all',
    @Query('searchQuery') searchQuery?: string,
    @Query('categoryIds') categoryIds?: string,
    @Query('sortBy') sortBy?: 'budget' | 'created_at',
    @Query('sortDirection') sortDirection?: 'asc' | 'desc',
  ) {
    let parsedCategoryIds: number[] = [];

    if (categoryIds) {
      parsedCategoryIds = categoryIds
        .split(',')
        .map((id) => parseInt(id, 10))
        .filter((n) => !isNaN(n));
    }

    return this.taskService.findAll(
      status,
      searchQuery,
      parsedCategoryIds,
      sortBy,
      sortDirection,
    );
  }

  @Get('my')
  async findMyTasks(
    @Req() req: RequestWithUser,
    @Query('status') status?: TaskStatus | 'all',
    @Query('sortBy') sortBy?: 'budget' | 'created_at',
    @Query('sortDirection') sortDirection?: 'asc' | 'desc',
  ) {
    return this.taskService.findUserTasks(
      req.user.id,
      status,
      sortBy,
      sortDirection,
    );
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.taskService.findOne(id);
  }

  @Patch(':id/reopen')
  async reopen(@Param('id', ParseIntPipe) id: number) {
    return this.taskService.reopen(id);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateTaskDto: UpdateTaskDto,
  ) {
    return this.taskService.update(id, updateTaskDto);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return this.taskService.remove(id);
  }
}
