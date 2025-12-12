import { PartialType } from '@nestjs/mapped-types';
import { CreateTaskDto } from './create-task.dto';
import { IsEnum, IsNumber, IsOptional, IsUUID } from 'class-validator';

export enum TaskStatus {
  Open = 'Open',
  Applied = 'Applied',
  Assigned = 'Assigned',
  Completed = 'Completed',
  Cancelled = 'Cancelled',
}

export class UpdateTaskDto extends PartialType(CreateTaskDto) {
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsNumber()
  finalBudget?: number;

  @IsOptional()
  @IsUUID()
  worker_id?: string;
}
