import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, EnquiryStatus, Gender } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEnquiryDto } from './dto/create-enquiry.dto';
import { UpdateEnquiryDto } from './dto/update-enquiry.dto';

export interface EnquiryFilterParams {
  user_id?: string | number;
  userId?: string | number;
  status?: string;
  date?: string;
  created_at?: { from?: string; to?: string };
  createdAt?: { from?: string; to?: string };
}

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

@Injectable()
export class EnquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEnquiryDto, userId: number) {
    const name = dto.name?.trim();
    const firstName = dto.firstName?.trim();
    const lastName = dto.lastName?.trim();
    if (!name && !firstName) {
      throw new BadRequestException('name or firstName is required');
    }
    const contact = dto.contact ?? dto.phone;
    if (!contact) {
      throw new BadRequestException('contact or phone is required');
    }

    const parts = name ? name.split(/\s+/) : [firstName ?? '', lastName ?? ''];
    const resolvedFirstName = firstName ?? parts.shift() ?? '';
    const resolvedLastName = lastName ?? parts.join(' ') ?? '';
    if (!resolvedFirstName) {
      throw new BadRequestException('name or firstName is required');
    }

    const existing = await this.prisma.enquiry.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const gender = this.normalizeGender(dto.gender);
    const followUp = dto.follow_up ?? dto.followUp;
    const result = await this.prisma.$transaction(async tx => {
      const enquiry = await tx.enquiry.create({
        data: {
          userId: BigInt(userId),
          firstName: resolvedFirstName,
          lastName: resolvedLastName,
          email: dto.email,
          phone: contact,
          date: dto.date ? new Date(dto.date) : new Date(),
          gender,
          dob: dto.dob ? new Date(dto.dob) : null,
          address: dto.address,
          country: dto.country,
          city: dto.city,
          state: dto.state,
          pincode: dto.pincode,
          interestedIn: dto.interested_in ?? dto.interestedIn ?? undefined,
          source: dto.source,
          goal: dto.goal,
          startBy: dto.start_by
            ? new Date(dto.start_by)
            : dto.startBy
              ? new Date(dto.startBy)
              : null,
          status: EnquiryStatus.LEAD,
        },
      });

      if (followUp) {
        await tx.followUp.create({
          data: {
            enquiryId: enquiry.id,
            userId: BigInt(userId),
            scheduleDate: new Date(followUp.schedule_date),
            method: this.normalizeMethod(followUp.method),
            status: 'PENDING',
          },
        });
      }

      if (followUp) {
        await tx.enquiry.update({
          where: { id: enquiry.id },
          data: { status: EnquiryStatus.FOLLOW_UP_SCHEDULED },
        });
      }

      return tx.enquiry.findUnique({
        where: { id: enquiry.id },
        include: { member: true, user: true, followUps: true },
      });
    });

    if (!result) throw new NotFoundException('Enquiry not found');
    return this.mapEnquiry(result);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: EnquiryFilterParams;
  }) {
    const page = params.page && params.page > 0 ? params.page : 1;
    const perPage = params.perPage ? Math.min(params.perPage, 100) : 15;
    const trashed = params.trashed ?? 'without';
    const where: Prisma.EnquiryWhereInput = {};

    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };

    if (params.q) {
      where.OR = [
        { firstName: { contains: params.q } },
        { lastName: { contains: params.q } },
        { email: { contains: params.q } },
        { phone: { contains: params.q } },
      ];
    }

    const filter = params.filter ?? {};
    const ownerId = filter.user_id ?? filter.userId;
    if (ownerId !== undefined) {
      const id = Number(ownerId);
      if (!Number.isSafeInteger(id) || id < 1) {
        throw new BadRequestException('filter[user_id] must be a positive integer');
      }
      where.userId = BigInt(id);
    }
    if (filter.status) {
      const status = this.normalizeEnquiryStatus(filter.status);
      if (!status) throw new BadRequestException('filter[status] is invalid');
      where.status = status;
    }
    if (filter.date) {
      const range = this.parseRange(filter.date);
      where.date = {};
      if (range.from) where.date.gte = range.from;
      if (range.to) where.date.lte = range.to;
    }
    const created = filter.created_at ?? filter.createdAt;
    if (created) {
      where.createdAt = {};
      if (created.from) where.createdAt.gte = new Date(created.from);
      if (created.to) where.createdAt.lte = new Date(created.to);
    }

    const include = this.buildInclude(params.include, trashed);
    const orderBy = this.buildOrder(params.sort);
    const [rows, total] = await Promise.all([
      this.prisma.enquiry.findMany({
        where,
        include,
        orderBy,
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.enquiry.count({ where }),
    ]);

    return {
      data: rows.map(row => this.mapEnquiry(row)),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashed: 'with' | 'only' | 'without' = 'without') {
    const where: Prisma.EnquiryWhereUniqueInput & Prisma.EnquiryWhereInput = { id: BigInt(id) };
    if (trashed === 'without') (where as Prisma.EnquiryWhereInput).deletedAt = null;
    if (trashed === 'only') (where as Prisma.EnquiryWhereInput).deletedAt = { not: null };
    const row = await this.prisma.enquiry.findFirst({
      where: where as Prisma.EnquiryWhereInput,
      include: { member: true, user: true, followUps: true },
    });
    if (!row) throw new NotFoundException(`Enquiry with ID ${id} not found`);
    return this.mapEnquiry(row);
  }

  async update(id: number, dto: UpdateEnquiryDto) {
    const where = { id: BigInt(id), deletedAt: null };
    const existing = await this.prisma.enquiry.findFirst({
      where,
      include: { member: true },
    });
    if (!existing) throw new NotFoundException(`Enquiry with ID ${id} not found`);
    if (existing.status === 'MEMBER' || existing.member) {
      if (dto.status !== undefined) {
        throw new UnprocessableEntityException({
          message: 'Enquiry has already been converted',
          errors: { status: ['Enquiry has already been converted'] },
        });
      }
    }

    const status = dto.status ? this.normalizeEnquiryStatus(dto.status) : undefined;
    if (status && status !== 'LEAD' && status !== 'LOST') {
      throw new UnprocessableEntityException('Only lead or lost can be set');
    }
    if (status === 'LOST') {
      const reason = dto.lost_reason ?? dto.lostReason;
      if (!reason?.trim()) {
        throw new UnprocessableEntityException({
          message: 'lost_reason is required',
          errors: { lost_reason: ['lost_reason is required'] },
        });
      }
    }

    const data: Prisma.EnquiryUpdateInput = {};
    if (dto.name !== undefined) {
      const parts = dto.name.trim().split(/\s+/);
      data.firstName = parts.shift() ?? '';
      data.lastName = parts.join(' ');
    }
    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.contact !== undefined || dto.phone !== undefined) data.phone = dto.contact ?? dto.phone;
    if (dto.date !== undefined) data.date = dto.date ? new Date(dto.date) : null;
    if (dto.dob !== undefined) data.dob = dto.dob ? new Date(dto.dob) : null;
    if (dto.gender !== undefined) data.gender = this.normalizeGender(dto.gender);
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.country !== undefined) data.country = dto.country;
    if (dto.city !== undefined) data.city = dto.city;
    if (dto.state !== undefined) data.state = dto.state;
    if (dto.pincode !== undefined) data.pincode = dto.pincode;
    if (dto.interested_in !== undefined) data.interestedIn = dto.interested_in;
    if (dto.interestedIn !== undefined) data.interestedIn = dto.interestedIn;
    if (dto.source !== undefined) data.source = dto.source;
    if (dto.goal !== undefined) data.goal = dto.goal;
    if (dto.start_by !== undefined) data.startBy = dto.start_by ? new Date(dto.start_by) : null;
    if (dto.startBy !== undefined) data.startBy = dto.startBy ? new Date(dto.startBy) : null;
    if (dto.user_id !== undefined || dto.userId !== undefined) {
      data.user = { connect: { id: BigInt(dto.user_id ?? dto.userId!) } };
    }
    if (status) {
      data.status = status;
      data.lostReason = status === 'LOST' ? (dto.lost_reason ?? dto.lostReason) : null;
    }

    if (status === 'LOST' && existing.member) {
      throw new UnprocessableEntityException('Converted enquiries cannot be changed');
    }

    const row = await this.prisma.enquiry.update({
      where: { id: BigInt(id) },
      data,
      include: { member: true, user: true, followUps: true },
    });
    return this.mapEnquiry(row);
  }

  async softDelete(id: number) {
    const existing = await this.findOne(id);
    await this.prisma.$transaction([
      this.prisma.followUp.updateMany({
        where: { enquiryId: BigInt(id) },
        data: { deletedAt: new Date() },
      }),
      this.prisma.enquiry.update({ where: { id: BigInt(id) }, data: { deletedAt: new Date() } }),
    ]);
    return existing;
  }

  async restore(id: number) {
    const row = await this.prisma.enquiry.findUnique({ where: { id: BigInt(id) } });
    if (!row?.deletedAt) throw new NotFoundException('Enquiry not found or not deleted');
    await this.prisma.$transaction([
      this.prisma.enquiry.update({ where: { id: BigInt(id) }, data: { deletedAt: null } }),
      this.prisma.followUp.updateMany({
        where: { enquiryId: BigInt(id) },
        data: { deletedAt: null },
      }),
    ]);
    return this.findOne(id);
  }

  async forceDelete(id: number) {
    const row = await this.prisma.enquiry.findUnique({ where: { id: BigInt(id) } });
    if (!row?.deletedAt)
      throw new ForbiddenException('Can only force delete soft-deleted enquiries');
    await this.prisma.enquiry.delete({ where: { id: BigInt(id) } });
  }

  async nestedFollowUps(enquiryId: number, page = 1, perPage = 25) {
    await this.findOne(enquiryId);
    const take = Math.min(perPage, 100);
    const [rows, total] = await Promise.all([
      this.prisma.followUp.findMany({
        where: { enquiryId: BigInt(enquiryId), deletedAt: null },
        orderBy: [{ scheduleDate: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * take,
        take,
      }),
      this.prisma.followUp.count({ where: { enquiryId: BigInt(enquiryId), deletedAt: null } }),
    ]);
    return {
      data: rows.map(row => this.mapFollowUp(row)),
      meta: { total, page, perPage: take, lastPage: Math.ceil(total / take) },
    };
  }

  async nestedCreate(
    enquiryId: number,
    dto: { schedule_date: string; method: string; outcome?: string; status?: string },
    userId: number
  ) {
    await this.findOne(enquiryId);
    const status = dto.status ? (dto.status.toUpperCase() as 'PENDING' | 'DONE') : 'PENDING';
    const row = await this.prisma.followUp.create({
      data: {
        enquiryId: BigInt(enquiryId),
        userId: BigInt(userId),
        scheduleDate: new Date(dto.schedule_date),
        method: this.normalizeMethod(dto.method),
        outcome: dto.outcome,
        status,
        completedAt: status === 'DONE' ? new Date() : null,
      },
    });
    await this.synchronizePipeline(enquiryId);
    return this.mapFollowUp(row);
  }

  private async synchronizePipeline(enquiryId: bigint | number) {
    const id = typeof enquiryId === 'number' ? BigInt(enquiryId) : enquiryId;
    const enquiry = await this.prisma.enquiry.findUnique({ where: { id } });
    if (!enquiry || enquiry.status === 'MEMBER' || enquiry.status === 'LOST') return;
    const pending = await this.prisma.followUp.findFirst({
      where: { enquiryId: id, status: 'PENDING', deletedAt: null },
    });
    await this.prisma.enquiry.update({
      where: { id },
      data: { status: pending ? 'FOLLOW_UP_SCHEDULED' : 'LEAD' },
    });
  }

  private buildInclude(include?: string, trashed: string = 'without'): Prisma.EnquiryInclude {
    const out: Prisma.EnquiryInclude = {};
    const names = new Set(
      (include ?? '')
        .split(',')
        .map(v => v.trim())
        .filter(Boolean)
    );
    if (names.has('followUps'))
      out.followUps = trashed === 'only' ? true : { where: { deletedAt: null } };
    if (names.has('member')) out.member = true;
    if (names.has('user')) out.user = true;
    return out;
  }

  private buildOrder(sort?: string): Prisma.EnquiryOrderByWithRelationInput[] {
    const out: Prisma.EnquiryOrderByWithRelationInput[] = [];
    const raw = (sort || '-id').split(',').filter(Boolean);
    for (const item of raw) {
      let field: string;
      let direction: 'asc' | 'desc';
      if (item.includes(':')) {
        [field, direction] = item.split(':') as [string, 'asc' | 'desc'];
      } else {
        direction = item.startsWith('-') ? 'desc' : 'asc';
        field = item.replace(/^[-+]/, '');
      }
      const allowed: Record<string, string> = {
        id: 'id',
        createdAt: 'createdAt',
        created_at: 'createdAt',
        date: 'date',
        name: 'firstName',
      };
      const prismaField = allowed[field];
      if (prismaField)
        out.push({
          [prismaField]: direction === 'desc' ? 'desc' : 'asc',
        } as Prisma.EnquiryOrderByWithRelationInput);
    }
    return out.length ? out : [{ id: 'desc' }];
  }

  private normalizeEnquiryStatus(status: string): EnquiryStatus | null {
    const normalized = status.toUpperCase();
    if (['LEAD', 'FOLLOW_UP_SCHEDULED', 'MEMBER', 'LOST'].includes(normalized)) {
      return normalized as EnquiryStatus;
    }
    return null;
  }

  private normalizeGender(gender?: Gender | 'male' | 'female' | 'other'): Gender {
    if (!gender) return Gender.MALE;
    const normalized = gender.toUpperCase();
    return normalized as Gender;
  }

  private normalizeMethod(method: string): 'CALL' | 'EMAIL' | 'IN_PERSON' | 'WHATSAPP' | 'OTHER' {
    return method.toUpperCase() as 'CALL' | 'EMAIL' | 'IN_PERSON' | 'WHATSAPP' | 'OTHER';
  }

  private parseRange(value: string) {
    const [from, to] = value.split('..');
    return {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    };
  }

  private mapFollowUp(row: Record<string, unknown>) {
    const id = BigInt(row.id as bigint);
    const enquiryId = BigInt(row.enquiryId as bigint);
    const userId = row.userId == null ? null : BigInt(row.userId as bigint);
    const schedule = (row.scheduleDate as Date | null) ?? null;
    const status = String(row.status).toLowerCase();
    const method = String(row.method).toLowerCase();
    return {
      id: Number(id),
      enquiry_id: Number(enquiryId),
      enquiryId: Number(enquiryId),
      user_id: userId ? Number(userId) : null,
      userId: userId ? Number(userId) : null,
      schedule_date: schedule ? schedule.toISOString().slice(0, 10) : null,
      scheduleDate: schedule ? schedule.toISOString().slice(0, 10) : null,
      method,
      outcome: (row.outcome as string) ?? null,
      status,
      created_at: (row.createdAt as Date).toISOString(),
      createdAt: (row.createdAt as Date).toISOString(),
      updated_at: (row.updatedAt as Date).toISOString(),
      updatedAt: (row.updatedAt as Date).toISOString(),
      deleted_at: row.deletedAt ? (row.deletedAt as Date).toISOString() : null,
      deletedAt: row.deletedAt ? (row.deletedAt as Date).toISOString() : null,
    };
  }

  private mapEnquiry(row: Record<string, unknown>) {
    const id = BigInt(row.id as bigint);
    const userId = BigInt(row.userId as bigint);
    const firstName = String(row.firstName ?? '');
    const lastName = String(row.lastName ?? '');
    const name = `${firstName}${lastName ? ` ${lastName}` : ''}`.trim();
    const phone = (row.phone as string) ?? null;
    const date = (row.date as Date | null) ?? null;
    const dob = (row.dob as Date | null) ?? null;
    const startBy = (row.startBy as Date | null) ?? null;
    const convertedAt = (row.convertedAt as Date | null) ?? null;
    const member = row.member as { id?: bigint } | null | undefined;
    const followUps = row.followUps as Array<Record<string, unknown>> | undefined;
    const next = followUps
      ?.filter(f => String(f.status) === 'PENDING' && !f.deletedAt)
      .sort(
        (a, b) =>
          new Date(a.scheduleDate as Date).getTime() - new Date(b.scheduleDate as Date).getTime()
      )[0];
    const status = String(row.status).toLowerCase();
    const createdAt = row.createdAt as Date;
    const updatedAt = row.updatedAt as Date;
    const deletedAt = (row.deletedAt as Date) ?? null;
    const interested = row.interestedIn;
    return {
      id: Number(id),
      user_id: Number(userId),
      userId: Number(userId),
      name,
      firstName,
      lastName,
      email: (row.email as string) ?? null,
      contact: phone,
      phone,
      date: date ? date.toISOString().slice(0, 10) : null,
      gender: String(row.gender).toLowerCase(),
      dob: dob ? dob.toISOString().slice(0, 10) : null,
      status,
      lost_reason: (row.lostReason as string) ?? null,
      lostReason: (row.lostReason as string) ?? null,
      converted_at: convertedAt ? convertedAt.toISOString() : null,
      convertedAt: convertedAt ? convertedAt.toISOString() : null,
      converted_member_id: member?.id ? Number(member.id) : null,
      convertedMemberId: member?.id ? Number(member.id) : null,
      next_follow_up_at: next?.scheduleDate
        ? (next.scheduleDate as Date).toISOString().slice(0, 10)
        : null,
      nextFollowUpAt: next?.scheduleDate
        ? (next.scheduleDate as Date).toISOString().slice(0, 10)
        : null,
      address: (row.address as string) ?? null,
      country: (row.country as string) ?? null,
      state: (row.state as string) ?? null,
      city: (row.city as string) ?? null,
      pincode: (row.pincode as string) ?? null,
      interested_in: Array.isArray(interested) ? interested : [],
      interestedIn: Array.isArray(interested) ? interested : [],
      source: (row.source as string) ?? null,
      goal: (row.goal as string) ?? null,
      start_by: startBy ? startBy.toISOString().slice(0, 10) : null,
      startBy: startBy ? startBy.toISOString().slice(0, 10) : null,
      created_at: createdAt.toISOString(),
      createdAt: createdAt.toISOString(),
      updated_at: updatedAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
      deleted_at: deletedAt ? deletedAt.toISOString() : null,
      deletedAt: deletedAt ? deletedAt.toISOString() : null,
    };
  }
}
