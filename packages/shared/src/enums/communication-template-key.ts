/**
 * Communication template keys - defines all automated communication types
 */
export enum CommunicationTemplateKey {
  WELCOME = 'welcome',
  INVOICE_ISSUED = 'invoice_issued',
  INVOICE_OVERDUE = 'invoice_overdue',
  PAYMENT_REMINDER = 'payment_reminder',
  PAYMENT_RECEIPT = 'payment_receipt',
  SUBSCRIPTION_RENEWAL = 'subscription_renewal',
  SUBSCRIPTION_EXPIRY = 'subscription_expiry',
  INACTIVE_MEMBER_REMINDER = 'inactive_member_reminder',
}

export type CommunicationTemplateKeyType = `${CommunicationTemplateKey}`;

export const CommunicationTemplateKeyLabels: Record<CommunicationTemplateKey, string> = {
  [CommunicationTemplateKey.WELCOME]: 'Welcome Email',
  [CommunicationTemplateKey.INVOICE_ISSUED]: 'Invoice Issued',
  [CommunicationTemplateKey.INVOICE_OVERDUE]: 'Invoice Overdue',
  [CommunicationTemplateKey.PAYMENT_REMINDER]: 'Payment Reminder',
  [CommunicationTemplateKey.PAYMENT_RECEIPT]: 'Payment Receipt',
  [CommunicationTemplateKey.SUBSCRIPTION_RENEWAL]: 'Subscription Renewal',
  [CommunicationTemplateKey.SUBSCRIPTION_EXPIRY]: 'Subscription Expiry',
  [CommunicationTemplateKey.INACTIVE_MEMBER_REMINDER]: 'Inactive Member Reminder',
};
