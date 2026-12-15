import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  CancelStaffLeaveDto,
  CreateStaffLeaveDto,
  ReviewStaffLeaveDto,
  UpdateStaffLeaveDto,
} from './dto/staff-leave.dto';
import { StaffIndexParams, StaffService, StaffUser } from './staff.service';

@ApiTags('staff-leaves')
@ApiBearerAuth()
@Controller('staff/leaves')
export class StaffLeavesController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @ApiOperation({ summary: 'List staff leave requests visible to the current user' })
  @ApiQuery({ name: 'q', required: false, description: 'Search reason and staff name' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'filter[staffId]', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[type]', required: false })
  @ApiQuery({
    name: 'filter[date][from]',
    required: false,
    description: 'Overlapping date range start',
  })
  @ApiQuery({
    name: 'filter[date][to]',
    required: false,
    description: 'Overlapping date range end',
  })
  async findLeaves(@Query() query: StaffIndexParams, @CurrentUser() user: StaffUser) {
    return this.staffService.findStaffLeaves(query, user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a leave request belonging to the current user or visible to a manager',
  })
  @ApiParam({ name: 'id', type: Number })
  async findLeave(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: StaffUser) {
    return this.staffService.findStaffLeave(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Submit a staff leave request' })
  async createLeave(@Body() dto: CreateStaffLeaveDto, @CurrentUser() user: StaffUser) {
    return this.staffService.createStaffLeave(dto, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a pending leave request' })
  @ApiParam({ name: 'id', type: Number })
  async updateLeave(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStaffLeaveDto,
    @CurrentUser() user: StaffUser
  ) {
    return this.staffService.updateStaffLeave(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete a pending leave request' })
  @ApiParam({ name: 'id', type: Number })
  async deleteLeave(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: StaffUser) {
    return this.staffService.deleteStaffLeave(id, user);
  }

  @Post(':id/review')
  @ApiOperation({ summary: 'Approve or reject another staff member’s pending leave request' })
  @ApiParam({ name: 'id', type: Number })
  async reviewLeave(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewStaffLeaveDto,
    @CurrentUser() user: StaffUser
  ) {
    return this.staffService.reviewStaffLeave(id, dto, user);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel an eligible leave request' })
  @ApiParam({ name: 'id', type: Number })
  async cancelLeave(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelStaffLeaveDto,
    @CurrentUser() user: StaffUser
  ) {
    return this.staffService.cancelStaffLeave(id, dto, user);
  }
}
