/**
 * Member activity types for audit logging
 */
export enum MemberActivityType {
  JOINED = 'joined',
  RENEWED = 'renewed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  REACTIVATED = 'reactivated',
}

export type MemberActivityTypeType = `${MemberActivityType}`;
