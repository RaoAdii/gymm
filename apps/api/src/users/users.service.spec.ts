import { describe, expect, it } from 'vitest';
import { assertMayAssignRoles } from './users.service';

describe('user role assignment authorization', () => {
  it('allows a super administrator to assign any existing role', () => {
    expect(() =>
      assertMayAssignRoles({ roleNames: ['super_admin'], permissionNames: [], roleIds: [1n] }, [2n])
    ).not.toThrow();
  });

  it('requires the assign roles permission for non-super-admin users', () => {
    expect(() =>
      assertMayAssignRoles({ roleNames: ['manager'], permissionNames: [], roleIds: [3n] }, [3n])
    ).toThrow('You do not have permission to assign roles');
  });

  it('does not allow assigning a role the actor does not hold', () => {
    expect(() =>
      assertMayAssignRoles(
        { roleNames: ['manager'], permissionNames: ['assign roles'], roleIds: [3n] },
        [4n]
      )
    ).toThrow('You cannot assign a role you do not hold');
  });

  it('allows an authorized user to assign a role they already hold', () => {
    expect(() =>
      assertMayAssignRoles(
        { roleNames: ['manager'], permissionNames: ['assign roles'], roleIds: [3n] },
        [3n]
      )
    ).not.toThrow();
  });
});
