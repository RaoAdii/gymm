import type { MemberWithRelations } from '../../members/members.service';
import type { UserWithRelations } from '../../users/users.service';

export class MemberPolicy {
  static canViewAny(_user: UserWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canView(_user: UserWithRelations, _member: MemberWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canCreate(_user: UserWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canUpdate(_user: UserWithRelations, _member: MemberWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canDelete(_user: UserWithRelations, _member: MemberWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canRestore(_user: UserWithRelations, _member: MemberWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canForceDelete(_user: UserWithRelations, _member: MemberWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canImport(_user: UserWithRelations): boolean {
    return true; // Handled by CASL ability
  }

  static canExport(_user: UserWithRelations): boolean {
    return true; // Handled by CASL ability
  }
}
