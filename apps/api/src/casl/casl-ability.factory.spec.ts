import { Action, CaslAbilityFactory } from './casl-ability.factory';

describe('CaslAbilityFactory', () => {
  const factory = new CaslAbilityFactory();

  it('maps seeded multiword permissions to the intended abilities', () => {
    const user = {
      roles: ['manager'],
      permissions: ['view invoices', 'force delete members', 'record payment'],
    };

    const ability = factory.createForUser(user);

    expect(ability.can(Action.Read, 'Invoice')).toBe(true);
    expect(ability.can(Action.ForceDelete, 'Member')).toBe(true);
    expect(ability.can(Action.Update, 'Invoice')).toBe(true);
    expect(ability.can(Action.Delete, 'Member')).toBe(false);
  });

  it('maps Laravel colon-style permission names', () => {
    const ability = factory.createForUser({
      roles: ['manager'],
      permissions: ['ViewAny:Invoice', 'ForceDeleteAny:Member'],
    });

    expect(ability.can(Action.Read, 'Invoice')).toBe(true);
    expect(ability.can(Action.ForceDelete, 'Member')).toBe(true);
  });

  it('allows super admins to manage every subject', () => {
    const user = { roles: ['super_admin'], permissions: [] };

    expect(factory.createForUser(user).can(Action.Delete, 'Invoice')).toBe(true);
  });
});
