import { Injectable } from '@nestjs/common';
import { AbilityBuilder, createMongoAbility, MongoAbility } from '@casl/ability';

export enum Action {
  Manage = 'manage',
  Create = 'create',
  Read = 'read',
  Update = 'update',
  Delete = 'delete',
  Restore = 'restore',
  ForceDelete = 'forceDelete',
  AssignRoles = 'assignRoles',
}

export type Subjects =
  | 'Service'
  | 'Plan'
  | 'Member'
  | 'Subscription'
  | 'Invoice'
  | 'InvoiceTransaction'
  | 'Enquiry'
  | 'FollowUp'
  | 'Expense'
  | 'Attendance'
  | 'StaffAttendance'
  | 'StaffLeave'
  | 'StaffActivity'
  | 'CommunicationTemplate'
  | 'CommunicationDelivery'
  | 'User'
  | 'Role'
  | 'Permission'
  | 'Settings'
  | 'Analytics'
  | 'all';

export type AppAbility = MongoAbility<[Action, Subjects]>;

export interface AbilityUser {
  roles: string[];
  permissions: string[];
}

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: AbilityUser): AppAbility {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    // Super admin can manage everything
    if (user.roles.includes('super_admin')) {
      can(Action.Manage, 'all');
      return build({
        detectSubjectType: (item: object) => item.constructor.name as Subjects,
      });
    }

    // Map both ordinary and multiword legacy permissions to abilities.
    for (const perm of user.permissions) {
      const [action, subject] = this.mapPermission(perm);
      if (action && subject) {
        can(action, subject);
      }
    }

    // Prevent privilege escalation: cannot assign roles/perms user doesn't have
    cannot(Action.AssignRoles, 'Role');
    cannot(Action.AssignRoles, 'Permission');

    return build({
      detectSubjectType: (item: object) => item.constructor.name as Subjects,
    });
  }

  private mapPermission(permission: string): [Action | null, Subjects | null] {
    const normalized = permission.trim().toLowerCase().replace(/\s+/g, ' ');
    const separator = normalized.indexOf(':');
    if (separator > 0) {
      const action = this.mapAction(normalized.slice(0, separator).replace(/[_-]/g, ' '));
      const subject = this.mapSubject(normalized.slice(separator + 1));
      return [action, subject];
    }

    const specialPermissions: Record<string, [Action, Subjects]> = {
      'record payment': [Action.Update, 'Invoice'],
      'refund payment': [Action.Update, 'Invoice'],
      'view invoice pdf': [Action.Read, 'Invoice'],
      'download invoice pdf': [Action.Read, 'Invoice'],
      'renew subscriptions': [Action.Update, 'Subscription'],
      'import members': [Action.Create, 'Member'],
      'export members': [Action.Read, 'Member'],
    };
    const special = specialPermissions[normalized];
    if (special) return special;

    const words = normalized.split(' ');
    let actionWords: string[];
    let subjectWords: string[];

    if (words[0] === 'force' && words[1] === 'delete') {
      actionWords = ['force delete'];
      subjectWords = words.slice(2);
    } else if (words[0] === 'restore' && words[1] === 'any') {
      actionWords = ['restore'];
      subjectWords = words.slice(2);
    } else if (words[0] === 'view' && words[1] === 'any') {
      actionWords = ['view'];
      subjectWords = words.slice(2);
    } else {
      actionWords = [words[0]];
      subjectWords = words.slice(1);
    }

    return [this.mapAction(actionWords.join(' ')), this.mapSubject(subjectWords.join(' '))];
  }

  private mapAction(action: string): Action | null {
    const actionMap: Record<string, Action> = {
      view: Action.Read,
      read: Action.Read,
      viewany: Action.Read,
      'view any': Action.Read,
      create: Action.Create,
      edit: Action.Update,
      update: Action.Update,
      delete: Action.Delete,
      restore: Action.Restore,
      restoreany: Action.Restore,
      'restore any': Action.Restore,
      forcedelete: Action.ForceDelete,
      'force delete': Action.ForceDelete,
      forcedeleteany: Action.ForceDelete,
      'force delete any': Action.ForceDelete,
      assign: Action.AssignRoles,
      assignroles: Action.AssignRoles,
      record: Action.Update, // for payments
      refund: Action.Update,
      renew: Action.Update,
      download: Action.Read,
    };
    return actionMap[action.toLowerCase()] ?? null;
  }

  private mapSubject(subject: string): Subjects | null {
    const subjectMap: Record<string, Subjects> = {
      user: 'User',
      users: 'User',
      role: 'Role',
      roles: 'Role',
      permission: 'Permission',
      permissions: 'Permission',
      service: 'Service',
      services: 'Service',
      plan: 'Plan',
      plans: 'Plan',
      member: 'Member',
      members: 'Member',
      subscription: 'Subscription',
      subscriptions: 'Subscription',
      invoice: 'Invoice',
      invoices: 'Invoice',
      'invoice transaction': 'InvoiceTransaction',
      'invoice transactions': 'InvoiceTransaction',
      enquiry: 'Enquiry',
      enquiries: 'Enquiry',
      'follow-up': 'FollowUp',
      'follow-ups': 'FollowUp',
      expense: 'Expense',
      expenses: 'Expense',
      attendance: 'Attendance',
      attendances: 'Attendance',
      'staff attendance': 'StaffAttendance',
      'staff attendances': 'StaffAttendance',
      'staff leave': 'StaffLeave',
      'staff leaves': 'StaffLeave',
      'staff activity': 'StaffActivity',
      'staff activities': 'StaffActivity',
      'communication template': 'CommunicationTemplate',
      'communication templates': 'CommunicationTemplate',
      'communication delivery': 'CommunicationDelivery',
      'communication deliveries': 'CommunicationDelivery',
      setting: 'Settings',
      settings: 'Settings',
      analytic: 'Analytics',
      analytics: 'Analytics',
    };
    return subjectMap[subject.toLowerCase()] ?? null;
  }
}
