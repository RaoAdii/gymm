import { Injectable, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { ConfigService } from '@nestjs/config';
import { Status } from '@prisma/client';
import { UserWithRelations } from '../users/users.service';
import { createHash } from 'node:crypto';
import { parseJwtExpirationSeconds } from './jwt-expiration';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService
  ) {}

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        permissions: { include: { permission: true } },
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== Status.ACTIVE) {
      throw new UnauthorizedException('User account is inactive');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password || '');
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = this.generateTokens(user);
    await this.saveRefreshTokenHash(Number(user.id), tokens.refreshToken);

    return {
      ...tokens,
      user: this.mapUserToResponse(user),
    };
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    let payload: { sub: number };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('app.jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (!Number.isSafeInteger(payload.sub) || payload.sub <= 0) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: BigInt(payload.sub) },
      include: {
        permissions: { include: { permission: true } },
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user || user.refreshTokenHash !== this.hashToken(refreshToken)) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (user.status !== Status.ACTIVE) {
      throw new UnauthorizedException('User account is inactive');
    }

    const tokens = this.generateTokens(user);
    await this.saveRefreshTokenHash(Number(user.id), tokens.refreshToken);

    return {
      ...tokens,
      user: this.mapUserToResponse(user),
    };
  }

  async getProfile(userId: number): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        permissions: { include: { permission: true } },
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.mapUserToResponse(user);
  }

  async logout(userId: number): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
  }

  private generateTokens(user: UserWithRelations): {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  } {
    const payload = {
      sub: Number(user.id),
      email: user.email,
      roles: user.roles?.map(r => r.role.name) ?? [],
      permissions: this.permissionNames(user),
    };

    const expiresIn = parseJwtExpirationSeconds(
      this.configService.getOrThrow<string>('app.jwt.expiresIn')
    );
    const accessToken = this.jwtService.sign(payload, { expiresIn });
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.getOrThrow<string>('app.jwt.refreshSecret'),
      expiresIn: parseJwtExpirationSeconds(
        this.configService.getOrThrow<string>('app.jwt.refreshExpiresIn')
      ),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn,
    };
  }

  private async saveRefreshTokenHash(userId: number, refreshToken: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: this.hashToken(refreshToken) },
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private mapUserToResponse(user: UserWithRelations): UserResponseDto {
    return {
      id: Number(user.id),
      name: user.name ?? '',
      email: user.email,
      status: user.status,
      roles:
        user.roles?.map(r => ({
          id: Number(r.role.id),
          name: r.role.name,
          guardName: r.role.guardName,
          permissions: r.role.permissions.map(rp => ({
            id: Number(rp.permission.id),
            name: rp.permission.name,
            guardName: rp.permission.guardName,
            createdAt: rp.permission.createdAt,
            updatedAt: rp.permission.updatedAt,
          })),
          createdAt: r.role.createdAt,
          updatedAt: r.role.updatedAt,
        })) ?? [],
      permissions: [
        ...(user.roles?.flatMap(r =>
          r.role.permissions.map(rp => ({
            id: Number(rp.permission.id),
            name: rp.permission.name,
            guardName: rp.permission.guardName,
            createdAt: rp.permission.createdAt,
            updatedAt: rp.permission.updatedAt,
          }))
        ) ?? []),
        ...(user.permissions?.map(({ permission }) => ({
          id: Number(permission.id),
          name: permission.name,
          guardName: permission.guardName,
          createdAt: permission.createdAt,
          updatedAt: permission.updatedAt,
        })) ?? []),
      ].filter(
        (permission, index, all) => all.findIndex(({ id }) => id === permission.id) === index
      ),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private permissionNames(user: UserWithRelations): string[] {
    return [
      ...(user.roles?.flatMap(role =>
        role.role.permissions.map(({ permission }) => permission.name)
      ) ?? []),
      ...(user.permissions?.map(({ permission }) => permission.name) ?? []),
    ].filter((name, index, all) => all.indexOf(name) === index);
  }
}
