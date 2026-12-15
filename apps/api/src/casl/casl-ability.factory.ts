import { Injectable } from '@nestjs/common';
import { AbilityBuilder, createMongoAbility, MongoAbility } from '@casl/ability';
import { User } from '@prisma/client';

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

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: User & { roles: string[]; permissions: string[] }): AppAbility {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    // Super admin can manage everything
    if (user.roles.includes('super_admin')) {
      can(Action.Manage, 'all');
      return build({
        detectSubjectType: (item: object) => item.constructor.name as Subjects,
      });
    }

    // Map permissions to abilities
    for (const perm of user.permissions) {
      const [action, subject] = perm.split(' ');
      if (action && subject) {
        const caslAction = this.mapAction(action);
        const caslSubject = this.mapSubject(subject);
        if (caslAction && caslSubject) {
          can(caslAction, caslSubject);
        }
      }
    }

    // Prevent privilege escalation: cannot assign roles/perms user doesn't have
    cannot(Action.AssignRoles, 'Role');
    cannot(Action.AssignRoles, 'Permission');

    return build({
      detectSubjectType: (item: object) => item.constructor.name as Subjects,
    });
  }

  private mapAction(action: string): Action | null {
    const actionMap: Record<string, Action> = {
      view: Action.Read,
      create: Action.Create,
      edit: Action.Update,
      update: Action.Update,
      delete: Action.Delete,
      restore: Action.Restore,
      'force delete': Action.ForceDelete,
      assign: Action.AssignRoles,
      record: Action.Update, // for payments
      refund: Action.Update,
      renew: Action.Update,
      download: Action.Read,
    };
    return actionMap[action.toLowerCase()] ?? null;
  }

  private mapSubject(subject: string): Subjects | null {
    const subjectMap: Record<string, Subjects> = {
      users: 'User',
      roles: 'Role',
      permissions: 'Permission',
      services: 'Service',
      plans: 'Plan',
      members: 'Member',
      subscriptions: 'Subscription',
      invoices: 'Invoice',
      'invoice transactions': 'InvoiceTransaction',
      enquiries: 'Enquiry',
      'follow-ups': 'FollowUp',
      expenses: 'Expense',
      attendances: 'Attendance',
      'staff attendances': 'StaffAttendance',
      'staff leaves': 'StaffLeave',
      'staff activities': 'StaffActivity',
      'communication templates': 'CommunicationTemplate',
      'communication deliveries': 'CommunicationDelivery',
      settings: 'Settings',
      analytics: 'Analytics',
    };
    return subjectMap[subject.toLowerCase()] ?? null;
  }
}
