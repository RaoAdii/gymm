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
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'User' })
  @ApiOperation({ summary: 'List all users' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'include', required: false, description: 'roles,permissions' })
  @ApiQuery({ name: 'filter[name]', required: false })
  @ApiQuery({ name: 'filter[email]', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
  async findAll(
    @Query('q') q?: string,
    @Query('page') page?: number,
    @Query('per_page') perPage?: number,
    @Query('sort') sort?: string,
    @Query('trashed') trashed?: 'with' | 'only' | 'without',
    @Query('include') include?: string,
    @Query('filter') filter?: Record<string, unknown>
  ) {
    return this.usersService.findAll({ q, page, perPage, sort, trashed, include, filter });
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'User' })
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.usersService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'User' })
  @ApiOperation({ summary: 'Create a new user' })
  async create(@Body() dto: CreateUserDto, @CurrentUser('id') userId: number) {
    return this.usersService.create(dto, userId);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'User' })
  @ApiOperation({ summary: 'Update a user' })
  @ApiParam({ name: 'id', type: Number })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: number
  ) {
    return this.usersService.update(id, dto, actorId);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'User' })
  @ApiOperation({ summary: 'Soft delete a user' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'User' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted user' })
  @ApiParam({ name: 'id', type: Number })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.restore(id);
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'User' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Force delete a user (permanent)' })
  @ApiParam({ name: 'id', type: Number })
  async forceDelete(@Param('id', ParseIntPipe) id: number) {
    await this.usersService.forceDelete(id);
  }
}
