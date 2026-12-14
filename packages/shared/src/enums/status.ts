/**
 * Generic status enum used by multiple models:
 * Service, Plan, Member, Enquiry, FollowUp, Expense, StaffLeave
 */
export enum Status {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  ARCHIVED = 'archived',
}

export type StatusType = `${Status}`;

export const StatusLabels: Record<Status, string> = {
  [Status.ACTIVE]: 'Active',
  [Status.INACTIVE]: 'Inactive',
  [Status.ARCHIVED]: 'Archived',
};

export const StatusColors: Record<Status, string> = {
  [Status.ACTIVE]: 'green',
  [Status.INACTIVE]: 'gray',
  [Status.ARCHIVED]: 'orange',
};
