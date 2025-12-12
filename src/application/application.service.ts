import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { TaskStatus } from '@prisma/client';

@Injectable()
export class ApplicationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(workerId: string, dto: CreateApplicationDto) {
    const task = await this.prisma.task.findUnique({
      where: { id: dto.taskId },
    });

    if (!task) throw new NotFoundException('Task not found');

    if (task.employer_id === workerId) {
      throw new BadRequestException('Employer cannot apply to their own task');
    }

    const existingApplication = await this.prisma.application.findUnique({
      where: {
        taskId_workerId: {
          taskId: dto.taskId,
          workerId: workerId,
        },
      },
    });

    if (existingApplication) {
      throw new BadRequestException('You have already applied to this task');
    }

    const application = await this.prisma.application.create({
      data: {
        taskId: dto.taskId,
        workerId: workerId,
        bidAmount: dto.bidAmount,
        message: dto.message,
        status: 'pending',
      },
    });

    await this.prisma.task.update({
      where: { id: dto.taskId },
      data: {
        applied_worker_ids: {
          push: workerId,
        },
      },
    });

    return application;
  }

  async findAllByTask(taskId: number) {
    return await this.prisma.application.findMany({
      where: { taskId },
      include: {
        worker: {
          select: {
            id: true,
            username: true,
            averageRating: true,
            ratingArray: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async acceptApplication(applicationId: number, employerId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { task: true },
    });

    if (!application) throw new NotFoundException('Application not found');

    if (application.task.employer_id !== employerId) {
      throw new BadRequestException(
        'Only the employer can accept applications',
      );
    }

    return await this.prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: applicationId },
        data: { status: 'accepted' },
      });

      await tx.application.updateMany({
        where: {
          taskId: application.taskId,
          id: { not: applicationId },
        },
        data: { status: 'rejected' },
      });

      await tx.task.update({
        where: { id: application.taskId },
        data: {
          status: TaskStatus.Assigned,
          worker_id: application.workerId,
          finalBudget: Number(application.bidAmount),
        },
      });

      return { success: true };
    });
  }

  async rejectApplication(applicationId: number, employerId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { task: true },
    });

    if (!application) throw new NotFoundException('Application not found');

    if (application.task.employer_id !== employerId) {
      throw new BadRequestException(
        'Only the employer can reject applications',
      );
    }

    return await this.prisma.application.update({
      where: { id: applicationId },
      data: { status: 'rejected' },
    });
  }
}
