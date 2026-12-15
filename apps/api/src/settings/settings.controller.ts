import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';
import { CaslGuard } from '../casl/casl.guard';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
@UseGuards(AuthGuard('jwt'), CaslGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Settings' })
  @ApiOperation({ summary: 'Read application settings' })
  async show() {
    return { data: await this.settingsService.get() };
  }

  @Put()
  @CheckAbilities({ action: Action.Update, subject: 'Settings' })
  @ApiOperation({ summary: 'Merge and persist application settings' })
  async update(@Body() update: UpdateSettingsDto) {
    return { data: await this.settingsService.update(update) };
  }
}
