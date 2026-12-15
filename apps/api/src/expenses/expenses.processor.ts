import { OnModuleInit } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ExpensesService } from './expenses.service';

@Processor('expenses')
export class ExpensesProcessor extends WorkerHost implements OnModuleInit {
  constructor(private readonly expensesService: ExpensesService) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.expensesService.scheduleDailyOverdueMarking();
  }

  async process(job: Job): Promise<{ updated: number }> {
    if (job.name !== 'mark-expenses-overdue') {
      throw new Error(`Unsupported expenses job: ${job.name}`);
    }
    return this.expensesService.markOverdue();
  }
}
