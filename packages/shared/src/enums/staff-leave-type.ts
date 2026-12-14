/**
 * Staff leave types
 */
export enum StaffLeaveType {
  ANNUAL = 'annual',
  SICK = 'sick',
  CASUAL = 'casual',
  MATERNITY = 'maternity',
  PATERNITY = 'paternity',
  UNPAID = 'unpaid',
  OTHER = 'other',
}

export type StaffLeaveTypeType = `${StaffLeaveType}`;

export const StaffLeaveTypeLabels: Record<StaffLeaveType, string> = {
  [StaffLeaveType.ANNUAL]: 'Annual Leave',
  [StaffLeaveType.SICK]: 'Sick Leave',
  [StaffLeaveType.CASUAL]: 'Casual Leave',
  [StaffLeaveType.MATERNITY]: 'Maternity Leave',
  [StaffLeaveType.PATERNITY]: 'Paternity Leave',
  [StaffLeaveType.UNPAID]: 'Unpaid Leave',
  [StaffLeaveType.OTHER]: 'Other',
};
