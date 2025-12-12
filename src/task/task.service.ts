import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { TaskStatus, UpdateTaskDto } from './dto/update-task.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class TaskService {
  constructor(private readonly prisma: PrismaService) {}

  async create(employerId: string, dto: CreateTaskDto) {
    return await this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description,
        budget: dto.budget,
        location: dto.location,
        deadline: dto.deadline,
        category_id: dto.category_id,
        employer_id: employerId,
      },
    });
  }

  async findAll(
    status?: TaskStatus | 'all',
    searchQuery?: string,
    categoryIds?: number[],
    sortBy: 'budget' | 'created_at' = 'created_at',
    sortDirection: 'asc' | 'desc' = 'desc',
  ) {
    const whereClause: any = {};

    if (status && status !== 'all') {
      whereClause.status = status;
    }

    if (categoryIds && categoryIds.length > 0) {
      whereClause.category_id = { in: categoryIds };
    }

    if (searchQuery) {
      whereClause.OR = [
        { title: { contains: searchQuery, mode: 'insensitive' } },
        { description: { contains: searchQuery, mode: 'insensitive' } },
      ];
    }

    return await this.prisma.task.findMany({
      where: whereClause,
      orderBy: {
        [sortBy]: sortDirection,
      },
      include: {
        category: true,
        employer: {
          select: {
            id: true,
            username: true,
            averageRating: true,
            ratingArray: true,
          },
        },
      },
    });
  }

  async findUserTasks(
    userId: string,
    status?: TaskStatus | 'all',
    sortBy: 'budget' | 'created_at' = 'created_at',
    sortDirection: 'asc' | 'desc' = 'desc',
  ) {
    const whereClause: any = {
      OR: [{ employer_id: userId }, { worker_id: userId }],
    };

    if (status && status !== 'all') {
      whereClause.status = status;
    }

    return await this.prisma.task.findMany({
      where: whereClause,
      orderBy: {
        [sortBy]: sortDirection,
      },
      include: {
        category: true,
      },
    });
  }

  async findOne(id: number) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        category: true,
        employer: {
          select: {
            id: true,
            username: true,
            email: true,
            averageRating: true,
          },
        },
        worker: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
        applications: true,
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    return task;
  }

  async update(id: number, dto: UpdateTaskDto) {
    await this.findOne(id);

    return await this.prisma.task.update({
      where: { id },
      data: {
        ...dto,
      } as Prisma.TaskUncheckedUpdateInput,
    });
  }

  async reopen(id: number) {
    await this.findOne(id);

    return await this.prisma.$transaction(async (tx) => {
      await tx.application.deleteMany({
        where: { taskId: id },
      });

      return await tx.task.update({
        where: { id },
        data: {
          status: TaskStatus.Open,
          worker_id: null,
          finalBudget: null,
          applied_worker_ids: [],
        },
      });
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return await this.prisma.task.delete({
      where: { id },
    });
  }
}
