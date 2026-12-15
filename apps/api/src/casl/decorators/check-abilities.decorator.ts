import { SetMetadata } from '@nestjs/common';
import type { Action, Subjects } from '../casl-ability.factory';

export interface RequiredAbility {
  action: Action;
  subject: Subjects;
}

export const CHECK_ABILITIES_KEY = 'check_abilities';

export const CheckAbilities = (...abilities: RequiredAbility[]) =>
  SetMetadata(CHECK_ABILITIES_KEY, abilities);
