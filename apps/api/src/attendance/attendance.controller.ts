import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateAttendanceDto } from './dto/create-attendance.dto';
import { AttendanceIndexParams, AttendanceService } from './attendance.service';

@ApiTags('attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Attendance' })
  @ApiOperation({ summary: 'List member attendance records' })
  @ApiQuery({ name: 'q', required: false, description: 'Search member name, code, or email' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false, description: 'Allowlisted fields, comma-separated' })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'include', required: false, description: 'member,subscription,checkedInBy' })
  @ApiQuery({ name: 'filter[memberId]', required: false })
  @ApiQuery({ name: 'filter[visitedOn]', required: false, description: 'Date or from..to' })
  @ApiQuery({ name: 'filter[createdAt]', required: false, description: 'Date or from..to' })
  async findAll(@Query() query: AttendanceIndexParams) {
    return this.attendanceService.findAll(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Attendance' })
  @ApiOperation({ summary: 'Get a member attendance record' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.attendanceService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Attendance' })
  @ApiOperation({ summary: 'Record a member check-in' })
  async checkIn(@Body() dto: CreateAttendanceDto, @CurrentUser('id') userId: bigint | number) {
    return this.attendanceService.checkIn(dto, userId);
  }
}
