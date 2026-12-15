import { OnModuleInit } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { SubscriptionsService } from './subscriptions.service';

@Processor('subscriptions')
export class SubscriptionsProcessor extends WorkerHost implements OnModuleInit {
  constructor(private readonly subscriptionsService: SubscriptionsService) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.subscriptionsService.scheduleDailyStatusUpdate();
  }

  async process(job: Job): Promise<{ updated: number; errors: number }> {
    if (job.name !== 'mark-subscriptions-status') {
      throw new Error(`Unsupported subscriptions job: ${job.name}`);
    }

    return this.subscriptionsService.markSubscriptionsStatus();
  }
}
