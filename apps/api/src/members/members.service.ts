import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { MemberImportDto } from './dto/member-import.dto';
import { MemberExportDto } from './dto/member-export.dto';
import { Prisma, Status, Gender } from '@prisma/client';

// Type aliases for complex nested types
export interface RolePermission {
  permission: {
    id: number | bigint;
    name: string;
    guardName: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

export interface RoleWithPermissions {
  id: number | bigint;
  name: string;
  guardName: string;
  permissions: RolePermission[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserRole {
  role: RoleWithPermissions;
}

export interface UserPermission {
  permission: {
    id: number | bigint;
    name: string;
    guardName: string;
  };
}

export interface MemberWithRelations {
  id: number;
  code: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  emergencyContact: string | null;
  healthIssue: string | null;
  gender: Gender;
  dob: Date;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  source: string | null;
  goal: string | null;
  emailCommunicationEnabled: boolean;
  status: string;
  joinedAt: Date;
  enquiryId: number | null;
  fullName: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  subscriptions?: Array<{
    id: number;
    startDate: Date;
    endDate: Date;
    status: string;
    plan?: { id: number; name: string } | null;
  }>;
  attendances?: Array<{
    id: number;
    checkedInAt: Date;
    checkedOutAt: Date | null;
    durationMinutes: number | null;
  }>;
  enquiry?: { id: number; name: string; status: string } | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface MemberFilterParams {
  name?: string;
  email?: string;
  phone?: string;
  status?: string;
  gender?: string;
  city?: string;
  country?: string;
  source?: string;
  goal?: string;
  joinedAt?: { from?: string; to?: string };
  createdAt?: { from?: string; to?: string };
}

@Injectable()
export class MembersService {
  constructor(private prisma: PrismaService) {}

  private readonly MEMBER_CODE_PREFIX = 'MEM';

  async create(dto: CreateMemberDto, _userId: number): Promise<MemberWithRelations> {
    // Check if email exists
    if (dto.email) {
      const existing = await this.prisma.member.findUnique({
        where: { email: dto.email },
      });
      if (existing) {
        throw new ConflictException('Email already exists');
      }
    }

    // Generate unique member code
    const memberCode = await this.generateMemberCode();

    const user = await this.prisma.member.create({
      data: {
        code: memberCode,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
        emergencyContact: dto.emergencyContact,
        healthIssue: dto.healthIssue,
        gender: dto.gender,
        dob: new Date(dto.dob),
        address: dto.address,
        city: dto.city,
        state: dto.state,
        country: dto.country,
        pincode: dto.pincode,
        source: dto.source ?? 'promotions',
        goal: dto.goal ?? 'fitness',
        emailCommunicationEnabled: dto.emailCommunicationEnabled ?? true,
        status: (dto.status as Status) ?? 'ACTIVE',
        joinedAt: dto.joinedAt ? new Date(dto.joinedAt) : new Date(),
        enquiry: dto.enquiryId ? { connect: { id: parseInt(dto.enquiryId, 10) } } : undefined,
      },
    });

    // If created from enquiry, update enquiry status
    if (dto.enquiryId) {
      await this.prisma.enquiry.update({
        where: { id: parseInt(dto.enquiryId, 10) },
        data: { status: 'MEMBER', convertedAt: new Date() },
      });
    }

    // Trigger welcome communication if enabled
    if (dto.emailCommunicationEnabled && dto.email) {
      // This would trigger the MemberCommunicationObserver
      // which sends welcome email via job
    }

    return this.mapMember(user);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: MemberFilterParams;
  }): Promise<{ data: MemberWithRelations[]; meta: PaginationMeta }> {
    const {
      q,
      page = 1,
      perPage = 15,
      sort = 'createdAt:desc',
      trashed = 'without',
      include,
      filter = {},
    } = params;

    const where: Prisma.MemberWhereInput = {};

    if (trashed === 'without') {
      where.deletedAt = null;
    } else if (trashed === 'only') {
      where.deletedAt = { not: null };
    }

    if (q) {
      where.OR = [
        { firstName: { contains: q } },
        { lastName: { contains: q } },
        { email: { contains: q } },
        { phone: { contains: q } },
        { code: { contains: q } },
      ];
    }

    if (filter.name) where.firstName = { contains: filter.name };
    if (filter.email) where.email = { contains: filter.email };
    if (filter.phone) where.phone = { contains: filter.phone };
    if (filter.status) where.status = filter.status as Status;
    if (filter.gender) where.gender = filter.gender as Gender;
    if (filter.city) where.city = { contains: filter.city };
    if (filter.country) where.country = { contains: filter.country };
    if (filter.source) where.source = { contains: filter.source };
    if (filter.goal) where.goal = { contains: filter.goal };
    if (filter.joinedAt) {
      where.joinedAt = {};
      if (filter.joinedAt.from) where.joinedAt.gte = new Date(filter.joinedAt.from);
      if (filter.joinedAt.to) where.joinedAt.lte = new Date(filter.joinedAt.to);
    }
    if (filter.createdAt) {
      where.createdAt = {};
      if (filter.createdAt.from) where.createdAt.gte = new Date(filter.createdAt.from);
      if (filter.createdAt.to) where.createdAt.lte = new Date(filter.createdAt.to);
    }

    const includeRelations: Prisma.MemberInclude = {};
    if (include?.includes('subscriptions')) {
      includeRelations.subscriptions = {
        where: trashed !== 'only' ? { deletedAt: null } : undefined,
      };
    }
    if (include?.includes('attendances')) {
      includeRelations.attendances = {
        where: trashed !== 'only' ? { deletedAt: null } : undefined,
      };
    }
    if (include?.includes('enquiry')) {
      includeRelations.enquiry = true;
    }

    const orderBy: Prisma.MemberOrderByWithRelationInput[] = [];
    sort.split(',').forEach(s => {
      const [field, direction] = s.split(':');
      if (
        field &&
        [
          'firstName',
          'lastName',
          'email',
          'code',
          'createdAt',
          'updatedAt',
          'joinedAt',
          'status',
        ].includes(field)
      ) {
        orderBy.push({ [field]: direction === 'desc' ? 'desc' : 'asc' });
      }
    });

    const [data, total] = await Promise.all([
      this.prisma.member.findMany({
        where,
        include: includeRelations,
        orderBy,
        skip: (page - 1) * perPage,
        take: Math.min(perPage, 100),
      }),
      this.prisma.member.count({ where }),
    ]);

    return {
      data: data.map(this.mapMember),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashed = 'without'): Promise<MemberWithRelations> {
    const where: Prisma.MemberWhereUniqueInput = { id };
    if (trashed === 'without') where.deletedAt = null;
    else if (trashed === 'only') where.deletedAt = { not: null };

    const includeRelations: Prisma.MemberInclude = {
      subscriptions: {
        where: trashed !== 'only' ? { deletedAt: null } : undefined,
        include: { plan: { select: { id: true, name: true } } },
      },
      attendances: { where: trashed !== 'only' ? { deletedAt: null } : undefined },
      enquiry: true,
    };

    const member = await this.prisma.member.findFirst({
      where,
      include: includeRelations,
    });

    if (!member) {
      throw new NotFoundException(`Member with ID ${id} not found`);
    }

    return this.mapMember(member);
  }

  async update(id: number, dto: UpdateMemberDto): Promise<MemberWithRelations> {
    await this.findOne(id);

    if (dto.email) {
      const existing = await this.prisma.member.findUnique({ where: { email: dto.email } });
      if (existing && Number(existing.id) !== id) {
        throw new ConflictException('Email already exists');
      }
    }

    // Create update data
    const { dob, joinedAt, enquiryId, ...restDto } = dto;
    const data: Prisma.MemberUpdateInput = { ...restDto };
    if (dob) {
      data.dob = new Date(dob);
    }
    if (joinedAt) {
      data.joinedAt = new Date(joinedAt);
    }
    if (enquiryId) {
      data.enquiry = { connect: { id: parseInt(enquiryId, 10) } };
    }
    if (dto.gender) {
      data.gender = dto.gender as Gender;
    }
    if (dto.status) {
      data.status = dto.status as Status;
    }

    const member = await this.prisma.member.update({ where: { id }, data });
    return this.mapMember(member);
  }

  async softDelete(id: number): Promise<MemberWithRelations> {
    await this.findOne(id);
    const member = await this.prisma.member.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    return this.mapMember(member);
  }

  async restore(id: number): Promise<MemberWithRelations> {
    const member = await this.prisma.member.findUnique({ where: { id } });
    if (!member || !member.deletedAt) {
      throw new NotFoundException(`Member with ID ${id} not found or not deleted`);
    }
    const restored = await this.prisma.member.update({
      where: { id },
      data: { deletedAt: null, status: 'ACTIVE' },
    });
    return this.mapMember(restored);
  }

  async forceDelete(id: number): Promise<void> {
    const member = await this.findOne(id, 'with');
    if (!member.deletedAt) {
      throw new ForbiddenException('Can only force delete soft-deleted members');
    }

    // Deletion protection: Cannot force delete if subscriptions exist
    const subscriptionsCount = await this.prisma.subscription.count({
      where: { memberId: id },
    });

    if (subscriptionsCount > 0) {
      throw new ForbiddenException(
        `Cannot force delete member with ${subscriptionsCount} existing subscription(s)`
      );
    }

    await this.prisma.member.delete({ where: { id } });
  }

  async importMembers(dto: MemberImportDto): Promise<{
    created: number;
    errors: Array<{ row: number; data: CreateMemberDto; error: string }>;
  }> {
    const results: {
      created: number;
      errors: Array<{ row: number; data: CreateMemberDto; error: string }>;
    } = { created: 0, errors: [] };

    for (let i = 0; i < dto.members.length; i++) {
      const memberDto = dto.members[i];
      try {
        await this.create(memberDto, 1); // System user ID
        results.created++;
      } catch (error) {
        const errorInfo = {
          row: i + 1,
          data: memberDto,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
        results.errors.push(errorInfo);

        if (!dto.skipErrors) {
          throw error;
        }
      }
    }

    return results;
  }

  async exportMembers(dto: MemberExportDto): Promise<MemberWithRelations[]> {
    const where: Prisma.MemberWhereInput = { deletedAt: null };

    if (dto.status && dto.status.length > 0) {
      where.status = { in: dto.status as Status[] };
    }
    const joinedAtFilter: Prisma.DateTimeFilter = {};
    if (dto.joinedAfter) {
      joinedAtFilter.gte = new Date(dto.joinedAfter);
    }
    if (dto.joinedBefore) {
      joinedAtFilter.lte = new Date(dto.joinedBefore);
    }
    if (Object.keys(joinedAtFilter).length > 0) {
      where.joinedAt = joinedAtFilter;
    }

    const members = await this.prisma.member.findMany({
      where,
      include: {
        subscriptions: { where: { deletedAt: null } },
        attendances: { where: { deletedAt: null } },
        enquiry: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return members.map(this.mapMember);
  }

  private async generateMemberCode(): Promise<string> {
    const lastMember = await this.prisma.member.findFirst({
      where: { code: { startsWith: this.MEMBER_CODE_PREFIX } },
      orderBy: { code: 'desc' },
      select: { code: true },
    });

    let nextNumber = 1;
    if (lastMember?.code) {
      const match = lastMember.code.match(/^MEM-(\d+)$/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }

    return `${this.MEMBER_CODE_PREFIX}-${String(nextNumber).padStart(4, '0')}`;
  }

  private mapMember(member: unknown): MemberWithRelations {
    const m = member as Record<string, unknown>;
    return {
      id: Number(m.id),
      code: String(m.code),
      firstName: String(m.firstName),
      lastName: String(m.lastName),
      fullName: `${String(m.firstName)} ${String(m.lastName)}`,
      email: (m.email as string) ?? null,
      phone: (m.phone as string) ?? null,
      emergencyContact: (m.emergencyContact as string) ?? null,
      healthIssue: (m.healthIssue as string) ?? null,
      gender: m.gender as Gender,
      dob: m.dob as Date,
      address: (m.address as string) ?? null,
      city: (m.city as string) ?? null,
      state: (m.state as string) ?? null,
      country: (m.country as string) ?? null,
      pincode: (m.pincode as string) ?? null,
      source: (m.source as string) ?? null,
      goal: (m.goal as string) ?? null,
      emailCommunicationEnabled: Boolean(m.emailCommunicationEnabled),
      status: String(m.status),
      joinedAt: m.joinedAt as Date,
      enquiryId: m.enquiryId ? Number(m.enquiryId) : null,
      createdAt: m.createdAt as Date,
      updatedAt: m.updatedAt as Date,
      deletedAt: (m.deletedAt as Date) ?? null,
      subscriptions: Array.isArray(m.subscriptions)
        ? (m.subscriptions as Array<Record<string, unknown>>).map(subscription => {
            const plan = subscription.plan as Record<string, unknown> | null;
            return {
              id: Number(subscription.id),
              startDate: subscription.startDate as Date,
              endDate: subscription.endDate as Date,
              status: String(subscription.status),
              plan: plan ? { id: Number(plan.id), name: String(plan.name) } : null,
            };
          })
        : undefined,
      attendances: Array.isArray(m.attendances)
        ? (m.attendances as Array<Record<string, unknown>>).map(attendance => ({
            id: Number(attendance.id),
            checkedInAt: attendance.checkedInAt as Date,
            checkedOutAt: (attendance.checkedOutAt as Date) ?? null,
            durationMinutes:
              attendance.durationMinutes === null || attendance.durationMinutes === undefined
                ? null
                : Number(attendance.durationMinutes),
          }))
        : undefined,
      enquiry: m.enquiry
        ? {
            id: Number((m.enquiry as Record<string, unknown>).id),
            name: String((m.enquiry as Record<string, unknown>).name),
            status: String((m.enquiry as Record<string, unknown>).status),
          }
        : null,
    };
  }
}
