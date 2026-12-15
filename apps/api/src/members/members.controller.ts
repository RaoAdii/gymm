import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiParam,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { MembersService, MemberFilterParams } from './members.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { MemberImportDto } from './dto/member-import.dto';
import { MemberExportDto } from './dto/member-export.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('members')
@ApiBearerAuth()
@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Member' })
  @ApiOperation({ summary: 'List all members' })
  @ApiQuery({ name: 'q', required: false, description: 'Global search' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false, description: 'field:dir,field2:dir' })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({
    name: 'include',
    required: false,
    description: 'Comma-separated relations (subscriptions,attendances,enquiry)',
  })
  @ApiQuery({ name: 'filter[name]', required: false })
  @ApiQuery({ name: 'filter[email]', required: false })
  @ApiQuery({ name: 'filter[phone]', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[gender]', required: false })
  @ApiQuery({ name: 'filter[city]', required: false })
  @ApiQuery({ name: 'filter[country]', required: false })
  @ApiQuery({ name: 'filter[source]', required: false })
  @ApiQuery({ name: 'filter[goal]', required: false })
  @ApiQuery({ name: 'filter[joinedAt][from]', required: false })
  @ApiQuery({ name: 'filter[joinedAt][to]', required: false })
  @ApiQuery({ name: 'filter[createdAt][from]', required: false })
  @ApiQuery({ name: 'filter[createdAt][to]', required: false })
  async findAll(
    @Query('q') q?: string,
    @Query('page') page?: number,
    @Query('per_page') perPage?: number,
    @Query('sort') sort?: string,
    @Query('trashed') trashed?: 'with' | 'only' | 'without',
    @Query('include') include?: string,
    @Query('filter') filter?: MemberFilterParams
  ) {
    return this.membersService.findAll({ q, page, perPage, sort, trashed, include, filter });
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Member' })
  @ApiOperation({ summary: 'Get a member by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.membersService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Member' })
  @ApiOperation({ summary: 'Create a new member' })
  async create(@Body() dto: CreateMemberDto, @CurrentUser('id') userId: number) {
    return this.membersService.create(dto, userId);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Member' })
  @ApiOperation({ summary: 'Update a member' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMemberDto) {
    return this.membersService.update(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Member' })
  @ApiOperation({ summary: 'Soft delete a member' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.membersService.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'Member' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted member' })
  @ApiParam({ name: 'id', type: Number })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.membersService.restore(id);
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'Member' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Force delete a member (permanent) - blocked if subscriptions exist' })
  @ApiParam({ name: 'id', type: Number })
  async forceDelete(@Param('id', ParseIntPipe) id: number) {
    await this.membersService.forceDelete(id);
  }

  @Post('import')
  @CheckAbilities({ action: Action.Create, subject: 'Member' })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import members from CSV/JSON' })
  @ApiBody({ type: MemberImportDto })
  async import(@Body() dto: MemberImportDto, @CurrentUser('id') _userId: number) {
    return this.membersService.importMembers(dto);
  }

  @Get('export')
  @CheckAbilities({ action: Action.Read, subject: 'Member' })
  @ApiOperation({ summary: 'Export members' })
  @ApiQuery({ name: 'status', required: false, type: [String], description: 'Filter by status' })
  @ApiQuery({
    name: 'joinedAfter',
    required: false,
    description: 'Export members joined after date',
  })
  @ApiQuery({
    name: 'joinedBefore',
    required: false,
    description: 'Export members joined before date',
  })
  async export(@Query() dto: MemberExportDto) {
    return this.membersService.exportMembers(dto);
  }
}
