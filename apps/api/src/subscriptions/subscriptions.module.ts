import { Module } from '@nestjs/common';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CaslModule } from '../casl/casl.module';
import { BullModule } from '@nestjs/bullmq';
import { SubscriptionsProcessor } from './subscriptions.processor';
import { SettingsModule } from '../settings/settings.module';
import { InvoicesModule } from '../invoices/invoices.module';

@Module({
  imports: [
    PrismaModule,
    CaslModule,
    SettingsModule,
    InvoicesModule,
    BullModule.registerQueue({
      name: 'subscriptions',
    }),
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, SubscriptionsProcessor],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
