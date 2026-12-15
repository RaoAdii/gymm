import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  async findAll(): Promise<
    Array<{
      id: number;
      name: string;
      guardName: string;
      permissions: Array<{
        id: number;
        name: string;
        guardName: string;
        createdAt: Date;
        updatedAt: Date;
      }>;
      createdAt: Date;
      updatedAt: Date;
    }>
  > {
    const roles = await this.prisma.role.findMany({
      include: {
        permissions: {
          include: { permission: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return roles.map(role => ({
      id: Number(role.id),
      name: role.name,
      guardName: role.guardName,
      permissions: role.permissions.map(rp => ({
        id: Number(rp.permission.id),
        name: rp.permission.name,
        guardName: rp.permission.guardName,
        createdAt: rp.permission.createdAt,
        updatedAt: rp.permission.updatedAt,
      })),
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    }));
  }

  async findOne(id: number): Promise<{
    id: number;
    name: string;
    guardName: string;
    permissions: Array<{
      id: number;
      name: string;
      guardName: string;
      createdAt: Date;
      updatedAt: Date;
    }>;
    createdAt: Date;
    updatedAt: Date;
  }> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found`);
    }

    return {
      id: Number(role.id),
      name: role.name,
      guardName: role.guardName,
      permissions: role.permissions.map(rp => ({
        id: Number(rp.permission.id),
        name: rp.permission.name,
        guardName: rp.permission.guardName,
        createdAt: rp.permission.createdAt,
        updatedAt: rp.permission.updatedAt,
      })),
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }
}
