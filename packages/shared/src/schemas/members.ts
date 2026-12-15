import { z } from 'zod';
import { Gender, Status } from '../enums';

// Base member schema
export const MemberBaseSchema = z.object({
  firstName: z.string().min(1).max(255),
  lastName: z.string().min(1).max(255),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(255).optional().nullable(),
  emergencyContact: z.string().max(255).optional().nullable(),
  healthIssue: z.string().optional().nullable(),
  gender: z.nativeEnum(Gender),
  dob: z.string().datetime(),
  address: z.string().optional().nullable(),
  city: z.string().max(255).optional().nullable(),
  state: z.string().max(255).optional().nullable(),
  country: z.string().max(255).optional().nullable(),
  pincode: z.string().optional().nullable(),
  source: z.string().max(255).optional().nullable(),
  goal: z.string().max(255).optional().nullable(),
  emailCommunicationEnabled: z.boolean().optional(),
  status: z.nativeEnum(Status).optional(),
  joinedAt: z.string().datetime().optional(),
  enquiryId: z.number().int().positive().optional(),
});

// Create member schema
export const CreateMemberSchema = MemberBaseSchema.required({
  firstName: true,
  lastName: true,
  gender: true,
  dob: true,
});

// Update member schema
export const UpdateMemberSchema = MemberBaseSchema.partial();

// Member response schema
export const MemberResponseSchema = z.object({
  id: z.number(),
  code: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  emergencyContact: z.string().nullable(),
  healthIssue: z.string().nullable(),
  gender: z.nativeEnum(Gender),
  dob: z.string().datetime(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  country: z.string().nullable(),
  pincode: z.string().nullable(),
  source: z.string().nullable(),
  goal: z.string().nullable(),
  emailCommunicationEnabled: z.boolean(),
  status: z.nativeEnum(Status),
  joinedAt: z.string().datetime(),
  enquiryId: z.number().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
  subscriptions: z.array(z.any()).optional(),
  attendances: z.array(z.any()).optional(),
});

// Member list query params
export const MemberListQuerySchema = z.object({
  q: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  per_page: z.coerce.number().int().positive().max(100).default(15),
  sort: z.string().optional(),
  trashed: z.enum(['with', 'only', 'without']).default('without'),
  include: z.string().optional(),
  'filter[name]': z.string().optional(),
  'filter[email]': z.string().optional(),
  'filter[phone]': z.string().optional(),
  'filter[status]': z.nativeEnum(Status).optional(),
  'filter[gender]': z.nativeEnum(Gender).optional(),
  'filter[city]': z.string().optional(),
  'filter[country]': z.string().optional(),
  'filter[source]': z.string().optional(),
  'filter[goal]': z.string().optional(),
  'filter[joinedAt][from]': z.string().datetime().optional(),
  'filter[joinedAt][to]': z.string().datetime().optional(),
  'filter[createdAt][from]': z.string().datetime().optional(),
  'filter[createdAt][to]': z.string().datetime().optional(),
});

// Member import schema
export const MemberImportSchema = z.object({
  members: z.array(
    z.object({
      firstName: z.string().min(1).max(255),
      lastName: z.string().min(1).max(255),
      email: z.string().email().optional().nullable(),
      phone: z.string().max(255).optional().nullable(),
      emergencyContact: z.string().max(255).optional().nullable(),
      healthIssue: z.string().optional().nullable(),
      gender: z.nativeEnum(Gender),
      dob: z.string().datetime(),
      address: z.string().optional().nullable(),
      city: z.string().max(255).optional().nullable(),
      state: z.string().max(255).optional().nullable(),
      country: z.string().max(255).optional().nullable(),
      pincode: z.string().optional().nullable(),
      source: z.string().max(255).optional().nullable(),
      goal: z.string().max(255).optional().nullable(),
      emailCommunicationEnabled: z.boolean().optional(),
      status: z.nativeEnum(Status).optional(),
      joinedAt: z.string().datetime().optional(),
      enquiryId: z.number().int().positive().optional(),
    })
  ),
  skipErrors: z.boolean().optional(),
});

// Member export schema
export const MemberExportSchema = z.object({
  status: z.array(z.nativeEnum(Status)).optional(),
  joinedAfter: z.string().datetime().optional(),
  joinedBefore: z.string().datetime().optional(),
});

// Type exports
export type CreateMemberDto = z.infer<typeof CreateMemberSchema>;
export type UpdateMemberDto = z.infer<typeof UpdateMemberSchema>;
export type MemberResponseDto = z.infer<typeof MemberResponseSchema>;
export type MemberListQueryDto = z.infer<typeof MemberListQuerySchema>;
export type MemberImportDto = z.infer<typeof MemberImportSchema>;
export type MemberExportDto = z.infer<typeof MemberExportSchema>;
