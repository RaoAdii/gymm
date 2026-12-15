import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateStaffAttendanceDto } from './dto/staff-attendance.dto';
import { StaffIndexParams, StaffService, StaffUser } from './staff.service';

@ApiTags('staff-attendance')
@ApiBearerAuth()
@Controller('staff/attendance')
export class StaffAttendanceController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Attendance' })
  @ApiOperation({ summary: 'List staff attendance records' })
  @ApiQuery({ name: 'q', required: false, description: 'Search staff names and emails' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'include', required: false, description: 'staff,checkedInBy' })
  @ApiQuery({ name: 'filter[staffId]', required: false })
  @ApiQuery({ name: 'filter[visitedOn]', required: false, description: 'Date or from..to' })
  async findAttendances(@Query() query: StaffIndexParams) {
    return this.staffService.findStaffAttendances(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Attendance' })
  @ApiOperation({ summary: 'Get a staff attendance record' })
  @ApiParam({ name: 'id', type: Number })
  async findAttendance(@Param('id', ParseIntPipe) id: number) {
    return this.staffService.findStaffAttendance(id);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Attendance' })
  @ApiOperation({ summary: 'Record a staff check-in' })
  async checkIn(@Body() dto: CreateStaffAttendanceDto, @CurrentUser() user: StaffUser) {
    return this.staffService.checkInStaff(dto, user);
  }
}
