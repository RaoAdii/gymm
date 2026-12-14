/**
 * Enquiry activity types for pipeline tracking
 */
export enum EnquiryActivityType {
  CREATED = 'created',
  CONTACTED = 'contacted',
  QUALIFIED = 'qualified',
  CONVERTED = 'converted',
  LOST = 'lost',
}

export type EnquiryActivityTypeType = `${EnquiryActivityType}`;
