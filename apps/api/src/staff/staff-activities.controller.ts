import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { StaffActivityIndexParams, StaffService } from './staff.service';

@ApiTags('staff-activities')
@ApiBearerAuth()
@Controller('staff/activities')
export class StaffActivitiesController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'StaffActivity' })
  @ApiOperation({ summary: 'List the staff activity audit log' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'filter[userId]', required: false })
  @ApiQuery({ name: 'filter[subjectType]', required: false })
  @ApiQuery({ name: 'filter[subjectId]', required: false })
  @ApiQuery({ name: 'filter[activityType]', required: false })
  async findActivities(@Query() query: StaffActivityIndexParams) {
    return this.staffService.findStaffActivities(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'StaffActivity' })
  @ApiOperation({ summary: 'Get a staff activity record' })
  @ApiParam({ name: 'id', type: Number })
  async findActivity(@Param('id', ParseIntPipe) id: number) {
    return this.staffService.findStaffActivity(id);
  }
}
