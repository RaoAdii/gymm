import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { BullModule } from '@nestjs/bullmq';
import { HealthModule } from './health/health.module';
import { CaslModule } from './casl/casl.module';
import { CaslGuard } from './casl/casl.guard';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { UsersModule } from './users/users.module';
import { RolesModule } from './roles/roles.module';
import { PermissionsModule } from './permissions/permissions.module';
import { ServicesModule } from './services/services.module';
import { PlansModule } from './plans/plans.module';
import { MembersModule } from './members/members.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { InvoicesModule } from './invoices/invoices.module';
import { EnquiriesModule } from './enquiries/enquiries.module';
import { FollowUpsModule } from './follow-ups/follow-ups.module';
import { SettingsModule } from './settings/settings.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { ExpensesModule } from './expenses/expenses.module';
import { AttendanceModule } from './attendance/attendance.module';
import { StaffModule } from './staff/staff.module';
import { CommunicationsModule } from './communications/communications.module';
import appConfiguration from './config/configuration';
import { validationSchema } from './config/validation.schema';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      cache: true,
      load: [appConfiguration],
      validationSchema,
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.getOrThrow<string>('app.redis.host'),
          port: config.getOrThrow<number>('app.redis.port'),
          password: config.get<string | undefined>('app.redis.password'),
          db: config.get<number>('app.redis.db') ?? 0,
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get<number>('app.security.rateLimit.windowMs') ?? 60_000,
          limit: config.get<number>('app.security.rateLimit.maxRequests') ?? 60,
        },
      ],
    }),
    PrismaModule,
    CaslModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    ServicesModule,
    PlansModule,
    MembersModule,
    SubscriptionsModule,
    InvoicesModule,
    EnquiriesModule,
    FollowUpsModule,
    SettingsModule,
    AnalyticsModule,
    ExpensesModule,
    AttendanceModule,
    StaffModule,
    CommunicationsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CaslGuard,
    },
  ],
})
export class AppModule {}
