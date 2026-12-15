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

    const tokens = await this.generateTokens(user);
    await this.saveRefreshToken(Number(user.id), tokens.refreshToken);

    return {
      ...tokens,
      user: this.mapUserToResponse(user),
    };
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    const user = await this.prisma.user.findFirst({
      where: { refreshToken },
      include: {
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
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (user.status !== Status.ACTIVE) {
      throw new UnauthorizedException('User account is inactive');
    }

    const tokens = await this.generateTokens(user);
    await this.saveRefreshToken(Number(user.id), tokens.refreshToken);

    return {
      ...tokens,
      user: this.mapUserToResponse(user),
    };
  }

  async getProfile(userId: number): Promise<AuthResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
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

    const tokens = await this.generateTokens(user);

    return {
      ...tokens,
      user: this.mapUserToResponse(user),
    };
  }

  async logout(userId: number): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
  }

  private async generateTokens(
    user: UserWithRelations
  ): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const payload = {
      sub: Number(user.id),
      email: user.email,
      roles: user.roles?.map(r => r.role.name) ?? [],
      permissions: user.roles?.flatMap(r => r.role.permissions.map(rp => rp.permission.name)) ?? [],
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('auth.jwt.refreshSecret'),
      expiresIn: this.configService.get<string>('auth.jwt.refreshExpiresIn'),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 900, // 15 minutes in seconds
    };
  }

  private async saveRefreshToken(userId: number, refreshToken: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken },
    });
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
      permissions:
        user.roles?.flatMap(r =>
          r.role.permissions.map(rp => ({
            id: Number(rp.permission.id),
            name: rp.permission.name,
            guardName: rp.permission.guardName,
            createdAt: rp.permission.createdAt,
            updatedAt: rp.permission.updatedAt,
          }))
        ) ?? [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
