import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

  async findAll(): Promise<
    Array<{ id: number; name: string; guardName: string; createdAt: Date; updatedAt: Date }>
  > {
    const permissions = await this.prisma.permission.findMany({
      orderBy: { name: 'asc' },
    });

    return permissions.map(p => ({
      id: Number(p.id),
      name: p.name,
      guardName: p.guardName,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }
}
