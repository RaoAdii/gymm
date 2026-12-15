import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CaslModule } from '../casl/casl.module';
import { StaffActivitiesController } from './staff-activities.controller';
import { StaffAttendanceController } from './staff-attendance.controller';
import { StaffLeavesController } from './staff-leaves.controller';
import { StaffService } from './staff.service';

@Module({
  imports: [PrismaModule, CaslModule],
  controllers: [StaffAttendanceController, StaffLeavesController, StaffActivitiesController],
  providers: [StaffService],
  exports: [StaffService],
})
export class StaffModule {}
