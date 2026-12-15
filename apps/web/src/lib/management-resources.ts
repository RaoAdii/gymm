export type ManagementFieldType =
  | 'text'
  | 'email'
  | 'number'
  | 'date'
  | 'datetime-local'
  | 'checkbox'
  | 'textarea'
  | 'select'
  | 'multi-select'
  | 'json';

export interface ManagementField {
  name: string;
  label: string;
  type: ManagementFieldType;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
  createOnly?: boolean;
  editOnly?: boolean;
  defaultValue?: string | number | boolean;
  readOnly?: boolean;
}

export interface ManagementResource {
  slug: string;
  title: string;
  endpoint: string;
  description: string;
  columns: Array<{ key: string; label: string }>;
  fields: ManagementField[];
  readOnly?: boolean;
  createOnly?: boolean;
  noDelete?: boolean;
  singleton?: boolean;
}

const statusOptions = [
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Inactive', value: 'INACTIVE' },
  { label: 'Archived', value: 'ARCHIVED' },
];

const genderOptions = [
  { label: 'Male', value: 'MALE' },
  { label: 'Female', value: 'FEMALE' },
  { label: 'Other', value: 'OTHER' },
];

export const managementResources: Record<string, ManagementResource> = {
  users: {
    slug: 'users',
    title: 'Staff accounts',
    endpoint: '/v1/users',
    description: 'Manage staff accounts that can sign in to Gymm.',
    columns: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'status', label: 'Status' },
      { key: 'contact', label: 'Contact' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true },
      {
        name: 'password',
        label: 'Password',
        type: 'text',
        required: true,
        createOnly: true,
      },
      { name: 'status', label: 'Status', type: 'select', options: statusOptions },
      { name: 'contact', label: 'Contact', type: 'text' },
      { name: 'dob', label: 'Date of birth', type: 'date' },
      { name: 'gender', label: 'Gender', type: 'select', options: genderOptions },
      { name: 'address', label: 'Address', type: 'textarea' },
      { name: 'country', label: 'Country', type: 'text' },
      { name: 'city', label: 'City', type: 'text' },
      { name: 'state', label: 'State', type: 'text' },
      { name: 'pincode', label: 'Postal code', type: 'text' },
      { name: 'roleIds', label: 'Roles', type: 'multi-select' },
    ],
  },
  subscriptions: {
    slug: 'subscriptions',
    title: 'Subscriptions',
    endpoint: '/v1/subscriptions',
    description: 'Manage memberships, dates, renewals, and lifecycle status.',
    columns: [
      { key: 'id', label: 'ID' },
      { key: 'member.firstName', label: 'Member' },
      { key: 'plan.name', label: 'Plan' },
      { key: 'startDate', label: 'Starts' },
      { key: 'endDate', label: 'Ends' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      { name: 'memberId', label: 'Member ID', type: 'number', required: true, createOnly: true },
      { name: 'planId', label: 'Plan ID', type: 'number', required: true },
      { name: 'startDate', label: 'Start date', type: 'date', required: true },
      { name: 'endDate', label: 'End date', type: 'date', required: true },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        options: ['UPCOMING', 'ONGOING', 'EXPIRING', 'EXPIRED', 'CANCELLED', 'RENEWED'].map(
          value => ({ label: value, value })
        ),
      },
      { name: 'autoRenew', label: 'Auto renew', type: 'checkbox', defaultValue: false },
    ],
  },
  invoices: {
    slug: 'invoices',
    title: 'Invoices',
    endpoint: '/v1/invoices',
    description: 'Review invoices, record payments, and download invoice PDFs.',
    columns: [
      { key: 'number', label: 'Invoice' },
      { key: 'member.firstName', label: 'Member' },
      { key: 'date', label: 'Date' },
      { key: 'total_amount', label: 'Total' },
      { key: 'due_amount', label: 'Balance' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      {
        name: 'subscription_id',
        label: 'Subscription ID',
        type: 'number',
        required: true,
        createOnly: true,
      },
      { name: 'date', label: 'Invoice date', type: 'date', createOnly: true },
      { name: 'due_date', label: 'Due date', type: 'date', createOnly: true },
      { name: 'discount', label: 'Discount (%)', type: 'number', createOnly: true },
      { name: 'discount_note', label: 'Discount note', type: 'text', createOnly: true },
      { name: 'tax', label: 'Tax (%)', type: 'number', createOnly: true },
    ],
    noDelete: true,
  },
  enquiries: {
    slug: 'enquiries',
    title: 'Enquiries',
    endpoint: '/v1/enquiries',
    description: 'Track prospective members and their follow-up progress.',
    columns: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'source', label: 'Source' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      { name: 'firstName', label: 'First name', type: 'text' },
      { name: 'lastName', label: 'Last name', type: 'text' },
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'date', label: 'Enquiry date', type: 'date' },
      { name: 'source', label: 'Source', type: 'text' },
      { name: 'goal', label: 'Goal', type: 'text' },
      { name: 'startBy', label: 'Interested start date', type: 'date' },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        options: [
          { label: 'Lead', value: 'lead' },
          { label: 'Lost', value: 'lost' },
        ],
        editOnly: true,
      },
      { name: 'lostReason', label: 'Lost reason', type: 'textarea', editOnly: true },
    ],
  },
  'follow-ups': {
    slug: 'follow-ups',
    title: 'Follow-ups',
    endpoint: '/v1/follow-ups',
    description: 'Schedule and record enquiry follow-up activity.',
    columns: [
      { key: 'enquiry.name', label: 'Enquiry' },
      { key: 'method', label: 'Method' },
      { key: 'scheduleDate', label: 'Scheduled' },
      { key: 'status', label: 'Status' },
      { key: 'outcome', label: 'Outcome' },
    ],
    fields: [
      { name: 'enquiryId', label: 'Enquiry ID', type: 'number', required: true },
      {
        name: 'method',
        label: 'Method',
        type: 'select',
        required: true,
        options: ['call', 'email', 'in_person', 'whatsapp', 'other'].map(value => ({
          label: value.replace('_', ' '),
          value,
        })),
      },
      { name: 'scheduleDate', label: 'Schedule date', type: 'datetime-local' },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        options: [
          { label: 'Pending', value: 'pending' },
          { label: 'Done', value: 'done' },
        ],
      },
      { name: 'outcome', label: 'Outcome', type: 'textarea' },
    ],
  },
  expenses: {
    slug: 'expenses',
    title: 'Expenses',
    endpoint: '/v1/expenses',
    description: 'Track gym expenses, vendors, due dates, and payment details.',
    columns: [
      { key: 'name', label: 'Expense' },
      { key: 'category', label: 'Category' },
      { key: 'vendor', label: 'Vendor' },
      { key: 'date', label: 'Date' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'amount', label: 'Amount', type: 'number', required: true },
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'dueDate', label: 'Due date', type: 'date' },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        options: ['pending', 'paid', 'overdue'].map(value => ({ label: value, value })),
      },
      { name: 'category', label: 'Category', type: 'text' },
      { name: 'vendor', label: 'Vendor', type: 'text' },
      {
        name: 'paymentMethod',
        label: 'Payment method',
        type: 'select',
        options: ['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'other'].map(value => ({
          label: value.replace('_', ' '),
          value,
        })),
      },
      { name: 'paymentReference', label: 'Payment reference', type: 'text' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
  },
  attendance: {
    slug: 'attendance',
    title: 'Member attendance',
    endpoint: '/v1/attendance',
    description: 'Review member check-ins and record a new visit.',
    columns: [
      { key: 'member.firstName', label: 'Member' },
      { key: 'checkedInAt', label: 'Checked in' },
      { key: 'checkedOutAt', label: 'Checked out' },
      { key: 'duration', label: 'Duration' },
    ],
    fields: [
      { name: 'memberId', label: 'Member ID', type: 'number', required: true },
      { name: 'checkedInAt', label: 'Check-in time', type: 'datetime-local' },
    ],
    createOnly: true,
    noDelete: true,
  },
  'staff-attendance': {
    slug: 'staff-attendance',
    title: 'Staff attendance',
    endpoint: '/v1/staff/attendance',
    description: 'Review staff check-ins and record staff attendance.',
    columns: [
      { key: 'staff.name', label: 'Staff member' },
      { key: 'checkedInAt', label: 'Checked in' },
      { key: 'checkedOutAt', label: 'Checked out' },
      { key: 'duration', label: 'Duration' },
    ],
    fields: [
      { name: 'staffId', label: 'Staff user ID', type: 'number', required: true },
      { name: 'checkedInAt', label: 'Check-in time', type: 'datetime-local' },
    ],
    createOnly: true,
    noDelete: true,
  },
  'staff-leaves': {
    slug: 'staff-leaves',
    title: 'Staff leave requests',
    endpoint: '/v1/staff/leaves',
    description: 'Submit, edit, review, and cancel staff leave requests.',
    columns: [
      { key: 'staff.name', label: 'Staff member' },
      { key: 'type', label: 'Type' },
      { key: 'startDate', label: 'From' },
      { key: 'endDate', label: 'To' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      { name: 'staffId', label: 'Staff user ID (manager only)', type: 'number' },
      {
        name: 'type',
        label: 'Leave type',
        type: 'select',
        required: true,
        options: ['casual', 'sick', 'unpaid', 'other', 'annual', 'maternity', 'paternity'].map(
          value => ({ label: value, value })
        ),
      },
      { name: 'startDate', label: 'Start date', type: 'date', required: true },
      { name: 'endDate', label: 'End date', type: 'date', required: true },
      { name: 'reason', label: 'Reason', type: 'textarea', required: true },
    ],
    noDelete: true,
  },
  'staff-activities': {
    slug: 'staff-activities',
    title: 'Staff activity log',
    endpoint: '/v1/staff/activities',
    description: 'Read-only record of staff changes and actions.',
    columns: [
      { key: 'user.name', label: 'Staff member' },
      { key: 'activityType', label: 'Activity' },
      { key: 'subjectType', label: 'Record type' },
      { key: 'subjectId', label: 'Record ID' },
      { key: 'createdAt', label: 'Time' },
    ],
    fields: [],
    readOnly: true,
    noDelete: true,
  },
  'communication-templates': {
    slug: 'communication-templates',
    title: 'Communication templates',
    endpoint: '/v1/communications/templates',
    description: 'Edit email templates and automatic delivery settings.',
    columns: [
      { key: 'name', label: 'Template' },
      { key: 'event', label: 'Event' },
      { key: 'subject', label: 'Subject' },
      { key: 'isSystem', label: 'System template' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      {
        name: 'event',
        label: 'Event',
        type: 'select',
        required: true,
        options: [
          'invoice_issued',
          'payment_reminder',
          'payment_receipt',
          'member_welcome',
          'membership_expiring',
          'membership_renewed',
          'membership_expired',
          'invoice_overdue',
          'member_inactive',
          'enquiry_follow_up',
        ].map(value => ({ label: value.replaceAll('_', ' '), value })),
      },
      {
        name: 'channel',
        label: 'Channel',
        type: 'select',
        options: [{ label: 'Email', value: 'EMAIL' }],
      },
      { name: 'subject', label: 'Subject', type: 'text', required: true },
      { name: 'body', label: 'Body', type: 'textarea', required: true },
    ],
  },
  'communication-deliveries': {
    slug: 'communication-deliveries',
    title: 'Communication deliveries',
    endpoint: '/v1/communications/deliveries',
    description: 'Inspect delivery attempts and their latest status.',
    columns: [
      { key: 'event', label: 'Event' },
      { key: 'recipient', label: 'Recipient' },
      { key: 'channel', label: 'Channel' },
      { key: 'status', label: 'Status' },
      { key: 'createdAt', label: 'Created' },
    ],
    fields: [],
    readOnly: true,
    noDelete: true,
  },
  roles: {
    slug: 'roles',
    title: 'Roles',
    endpoint: '/v1/roles',
    description: 'Review the roles available to staff accounts.',
    columns: [
      { key: 'name', label: 'Role' },
      { key: 'guardName', label: 'Guard' },
      { key: '_count.users', label: 'Users' },
    ],
    fields: [],
    readOnly: true,
    noDelete: true,
  },
  permissions: {
    slug: 'permissions',
    title: 'Permissions',
    endpoint: '/v1/permissions',
    description: 'Review the permission capabilities configured for the app.',
    columns: [
      { key: 'name', label: 'Permission' },
      { key: 'guardName', label: 'Guard' },
    ],
    fields: [],
    readOnly: true,
    noDelete: true,
  },
  settings: {
    slug: 'settings',
    title: 'Settings',
    endpoint: '/v1/settings',
    description: 'Review or update the gym-wide settings document.',
    columns: [],
    fields: [{ name: 'settings', label: 'Settings JSON', type: 'json', required: true }],
    singleton: true,
    noDelete: true,
  },
};

export function getManagementResource(slug: string | string[] | undefined) {
  const key = Array.isArray(slug) ? slug[0] : slug;
  return key ? managementResources[key] : undefined;
}
