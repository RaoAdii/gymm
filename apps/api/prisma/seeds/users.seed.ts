// Users seed (equivalent to UserSeeder)
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;

export async function seedUsers(prisma: PrismaClient) {
  console.log('  👥 Seeding users...');

  const passwordHash = await bcrypt.hash('password123', BCRYPT_ROUNDS);

  // Super Admin
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@gymie.local' },
    update: {},
    create: {
      email: 'superadmin@gymie.local',
      name: 'Super Admin',
      password: passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  // Assign super_admin role
  const superAdminRole = await prisma.role.findUnique({
    where: { name_guardName: { name: 'super_admin', guardName: 'web' } },
  });
  if (superAdminRole) {
    await prisma.modelHasRole.upsert({
      where: {
        roleId_modelType_modelId: {
          roleId: superAdminRole.id,
          modelType: 'User',
          modelId: superAdmin.id,
        },
      },
      update: {},
      create: {
        roleId: superAdminRole.id,
        modelType: 'User',
        modelId: superAdmin.id,
      },
    });
  }

  // Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@gymie.local' },
    update: {},
    create: {
      email: 'admin@gymie.local',
      name: 'Admin User',
      password: passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  const adminRole = await prisma.role.findUnique({
    where: { name_guardName: { name: 'admin', guardName: 'web' } },
  });
  if (adminRole) {
    await prisma.modelHasRole.upsert({
      where: {
        roleId_modelType_modelId: {
          roleId: adminRole.id,
          modelType: 'User',
          modelId: admin.id,
        },
      },
      update: {},
      create: {
        roleId: adminRole.id,
        modelType: 'User',
        modelId: admin.id,
      },
    });
  }

  // Manager
  const manager = await prisma.user.upsert({
    where: { email: 'manager@gymie.local' },
    update: {},
    create: {
      email: 'manager@gymie.local',
      name: 'Manager User',
      password: passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  const managerRole = await prisma.role.findUnique({
    where: { name_guardName: { name: 'manager', guardName: 'web' } },
  });
  if (managerRole) {
    await prisma.modelHasRole.upsert({
      where: {
        roleId_modelType_modelId: {
          roleId: managerRole.id,
          modelType: 'User',
          modelId: manager.id,
        },
      },
      update: {},
      create: {
        roleId: managerRole.id,
        modelType: 'User',
        modelId: manager.id,
      },
    });
  }

  // Staff
  const staff = await prisma.user.upsert({
    where: { email: 'staff@gymie.local' },
    update: {},
    create: {
      email: 'staff@gymie.local',
      name: 'Staff User',
      password: passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  const staffRole = await prisma.role.findUnique({
    where: { name_guardName: { name: 'staff', guardName: 'web' } },
  });
  if (staffRole) {
    await prisma.modelHasRole.upsert({
      where: {
        roleId_modelType_modelId: {
          roleId: staffRole.id,
          modelType: 'User',
          modelId: staff.id,
        },
      },
      update: {},
      create: {
        roleId: staffRole.id,
        modelType: 'User',
        modelId: staff.id,
      },
    });
  }

  // Trainer
  const trainer = await prisma.user.upsert({
    where: { email: 'trainer@gymie.local' },
    update: {},
    create: {
      email: 'trainer@gymie.local',
      name: 'Trainer User',
      password: passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  const trainerRole = await prisma.role.findUnique({
    where: { name_guardName: { name: 'trainer', guardName: 'web' } },
  });
  if (trainerRole) {
    await prisma.modelHasRole.upsert({
      where: {
        roleId_modelType_modelId: {
          roleId: trainerRole.id,
          modelType: 'User',
          modelId: trainer.id,
        },
      },
      update: {},
      create: {
        roleId: trainerRole.id,
        modelType: 'User',
        modelId: trainer.id,
      },
    });
  }

  // Inactive user (for testing inactive user blocking)
  const inactiveUser = await prisma.user.upsert({
    where: { email: 'inactive@gymie.local' },
    update: {},
    create: {
      email: 'inactive@gymie.local',
      name: 'Inactive User',
      password: passwordHash,
      status: 'INACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  const inactiveRole = await prisma.role.findUnique({
    where: { name_guardName: { name: 'staff', guardName: 'web' } },
  });
  if (inactiveRole) {
    await prisma.modelHasRole.upsert({
      where: {
        roleId_modelType_modelId: {
          roleId: inactiveRole.id,
          modelType: 'User',
          modelId: inactiveUser.id,
        },
      },
      update: {},
      create: {
        roleId: inactiveRole.id,
        modelType: 'User',
        modelId: inactiveUser.id,
      },
    });
  }

  console.log('    ✅ Created demo users:');
  console.log('       - superadmin@gymie.local (super_admin)');
  console.log('       - admin@gymie.local (admin)');
  console.log('       - manager@gymie.local (manager)');
  console.log('       - staff@gymie.local (staff)');
  console.log('       - trainer@gymie.local (trainer)');
  console.log('       - inactive@gymie.local (staff, INACTIVE)');
  console.log('    🔑 Default password: password123');
}