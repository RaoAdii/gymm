/**
 * Expense payment methods
 */
export enum ExpensePaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  UPI = 'upi',
  BANK_TRANSFER = 'bank_transfer',
  CHEQUE = 'cheque',
  OTHER = 'other',
}

export type ExpensePaymentMethodType = `${ExpensePaymentMethod}`;

export const ExpensePaymentMethodLabels: Record<ExpensePaymentMethod, string> = {
  [ExpensePaymentMethod.CASH]: 'Cash',
  [ExpensePaymentMethod.CARD]: 'Card',
  [ExpensePaymentMethod.UPI]: 'UPI',
  [ExpensePaymentMethod.BANK_TRANSFER]: 'Bank Transfer',
  [ExpensePaymentMethod.CHEQUE]: 'Cheque',
  [ExpensePaymentMethod.OTHER]: 'Other',
};
