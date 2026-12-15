import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CaslModule } from '../casl/casl.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ExpensesController } from './expenses.controller';
import { ExpensesProcessor } from './expenses.processor';
import { ExpensesService } from './expenses.service';

@Module({
  imports: [PrismaModule, CaslModule, BullModule.registerQueue({ name: 'expenses' })],
  controllers: [ExpensesController],
  providers: [ExpensesService, ExpensesProcessor],
  exports: [ExpensesService],
})
export class ExpensesModule {}
