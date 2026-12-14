/**
 * Communication delivery status
 */
export enum CommunicationDeliveryStatus {
  PENDING = 'pending',
  SENT = 'sent',
  FAILED = 'failed',
  BOUNCED = 'bounced',
  OPENED = 'opened',
  CLICKED = 'clicked',
}

export type CommunicationDeliveryStatusType = `${CommunicationDeliveryStatus}`;

export const CommunicationDeliveryStatusColors: Record<CommunicationDeliveryStatus, string> = {
  [CommunicationDeliveryStatus.PENDING]: 'yellow',
  [CommunicationDeliveryStatus.SENT]: 'green',
  [CommunicationDeliveryStatus.FAILED]: 'red',
  [CommunicationDeliveryStatus.BOUNCED]: 'red',
  [CommunicationDeliveryStatus.OPENED]: 'blue',
  [CommunicationDeliveryStatus.CLICKED]: 'purple',
};
