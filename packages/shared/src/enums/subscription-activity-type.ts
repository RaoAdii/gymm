/**
 * Subscription activity types for audit logging
 */
export enum SubscriptionActivityType {
  CREATED = 'created',
  RENEWED = 'renewed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  OVERDUE = 'overdue',
}

export type SubscriptionActivityTypeType = `${SubscriptionActivityType}`;
