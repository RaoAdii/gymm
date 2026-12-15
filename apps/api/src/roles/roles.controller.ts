import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Role' })
  @ApiOperation({ summary: 'List all roles with permissions' })
  async findAll() {
    return this.rolesService.findAll();
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Role' })
  @ApiOperation({ summary: 'Get a role by ID' })
  @ApiParam({ name: 'id', type: Number })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.rolesService.findOne(id);
  }
}
