import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Prisma, Status, Gender } from '@prisma/client';
import * as bcrypt from 'bcrypt';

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
    createdAt: Date;
    updatedAt: Date;
  };
}

export interface UserWithRelations {
  id: number | bigint;
  name: string | null;
  email: string;
  status: string;
  contact: string | null;
  emergencyContact: string | null;
  dob: Date | null;
  gender: Gender | null;
  address: string | null;
  country: string | null;
  city: string | null;
  state: string | null;
  pincode: number | null;
  joiningDate: Date | null;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  roles?: UserRole[];
  permissions?: UserPermission[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface UserFilterParams {
  name?: string;
  email?: string;
  status?: string;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateUserDto, _userId: number): Promise<UserWithRelations> {
    // Check if email exists
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        ...dto,
        password: hashedPassword,
        status: dto.status ?? 'ACTIVE',
        gender: dto.gender ?? Gender.MALE,
        pincode: dto.pincode ? parseInt(dto.pincode, 10) : undefined,
      },
    });

    return this.mapUser(user);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: UserFilterParams;
  }): Promise<{ data: UserWithRelations[]; meta: PaginationMeta }> {
    const {
      q,
      page = 1,
      perPage = 15,
      sort = 'createdAt:desc',
      trashed = 'without',
      include,
      filter = {},
    } = params;

    const where: Prisma.UserWhereInput = {};

    if (trashed === 'without') {
      where.deletedAt = null;
    } else if (trashed === 'only') {
      where.deletedAt = { not: null };
    }

    if (q) {
      where.OR = [{ name: { contains: q } }, { email: { contains: q } }];
    }

    if (filter.name) where.name = { contains: filter.name };
    if (filter.email) where.email = { contains: filter.email };
    if (filter.status) where.status = filter.status as Status;

    const includeRelations: Prisma.UserInclude = {};
    if (include?.includes('roles')) {
      includeRelations.roles = {
        include: { role: { include: { permissions: { include: { permission: true } } } } },
      };
    }
    if (include?.includes('permissions')) {
      includeRelations.permissions = { include: { permission: true } };
    }

    const orderBy: Prisma.UserOrderByWithRelationInput[] = [];
    sort.split(',').forEach(s => {
      const [field, direction] = s.split(':');
      if (field && ['name', 'email', 'createdAt', 'updatedAt'].includes(field)) {
        orderBy.push({ [field]: direction === 'desc' ? 'desc' : 'asc' });
      }
    });

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: includeRelations,
        orderBy,
        skip: (page - 1) * perPage,
        take: Math.min(perPage, 100),
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: data.map(this.mapUser),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashed = 'without'): Promise<UserWithRelations> {
    const where: Prisma.UserWhereUniqueInput = { id };
    if (trashed === 'without') where.deletedAt = null;
    else if (trashed === 'only') where.deletedAt = { not: null };

    const user = await this.prisma.user.findFirst({
      where,
      include: {
        roles: {
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
        permissions: { include: { permission: true } },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return this.mapUser(user);
  }

  async update(id: number, dto: UpdateUserDto): Promise<UserWithRelations> {
    await this.findOne(id);

    if (dto.email) {
      const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
      if (existing && Number(existing.id) !== id) {
        throw new ConflictException('Email already exists');
      }
    }

    // Create update data without pincode from dto (to avoid type conflict)
    const { pincode, ...restDto } = dto;
    const data: Prisma.UserUpdateInput = { ...restDto };
    if (dto.password) {
      data.password = await bcrypt.hash(dto.password, 12);
    }
    if (dto.gender) {
      data.gender = dto.gender as Gender;
    }
    if (pincode) {
      data.pincode = parseInt(pincode, 10);
    }

    const user = await this.prisma.user.update({ where: { id }, data });
    return this.mapUser(user);
  }

  async softDelete(id: number): Promise<UserWithRelations> {
    await this.findOne(id);
    const user = await this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    return this.mapUser(user);
  }

  async restore(id: number): Promise<UserWithRelations> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || !user.deletedAt) {
      throw new NotFoundException(`User with ID ${id} not found or not deleted`);
    }
    const restored = await this.prisma.user.update({
      where: { id },
      data: { deletedAt: null, status: 'ACTIVE' },
    });
    return this.mapUser(restored);
  }

  async forceDelete(id: number): Promise<void> {
    const user = await this.findOne(id, 'with');
    if (!user.deletedAt) {
      throw new ForbiddenException('Can only force delete soft-deleted users');
    }
    await this.prisma.user.delete({ where: { id } });
  }

  private mapUser(user: unknown): UserWithRelations {
    const u = user as Record<string, unknown>;
    return {
      id: Number(u.id),
      name: (u.name as string) ?? null,
      email: String(u.email),
      status: String(u.status),
      contact: (u.contact as string) ?? null,
      emergencyContact: (u.emergencyContact as string) ?? null,
      dob: (u.dob as Date) ?? null,
      gender: ((u.gender as string) ?? null) as Gender | null,
      address: (u.address as string) ?? null,
      country: (u.country as string) ?? null,
      city: (u.city as string) ?? null,
      state: (u.state as string) ?? null,
      pincode: (u.pincode as number) ?? null,
      joiningDate: (u.joiningDate as Date) ?? null,
      emailVerifiedAt: (u.emailVerifiedAt as Date) ?? null,
      createdAt: u.createdAt as Date,
      updatedAt: u.updatedAt as Date,
      deletedAt: (u.deletedAt as Date) ?? null,
      roles: (u.roles as Array<Record<string, unknown>>)?.map(r => ({
        role: {
          id: Number((r.role as Record<string, unknown>).id),
          name: String((r.role as Record<string, unknown>).name),
          guardName: String((r.role as Record<string, unknown>).guardName),
          permissions:
            (
              (r.role as Record<string, unknown>).permissions as Array<Record<string, unknown>>
            )?.map(rp => ({
              permission: {
                id: Number((rp.permission as Record<string, unknown>).id),
                name: String((rp.permission as Record<string, unknown>).name),
                guardName: String((rp.permission as Record<string, unknown>).guardName),
                createdAt: (rp.permission as Record<string, unknown>).createdAt as Date,
                updatedAt: (rp.permission as Record<string, unknown>).updatedAt as Date,
              },
            })) ?? [],
          createdAt: (r.role as Record<string, unknown>).createdAt as Date,
          updatedAt: (r.role as Record<string, unknown>).updatedAt as Date,
        },
      })),
      permissions: (u.permissions as Array<Record<string, unknown>>)?.map(p => ({
        permission: {
          id: Number((p.permission as Record<string, unknown>).id),
          name: String((p.permission as Record<string, unknown>).name),
          guardName: String((p.permission as Record<string, unknown>).guardName),
          createdAt: (p.permission as Record<string, unknown>).createdAt as Date,
          updatedAt: (p.permission as Record<string, unknown>).updatedAt as Date,
        },
      })),
    };
  }
}
