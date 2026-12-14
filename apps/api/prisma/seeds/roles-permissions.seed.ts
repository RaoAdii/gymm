// Roles & Permissions seed (equivalent to ShieldSeeder)
import { PrismaClient } from '@prisma/client';

const permissions = [
  // User permissions
  { name: 'view users', guardName: 'web' },
  { name: 'create users', guardName: 'web' },
  { name: 'edit users', guardName: 'web' },
  { name: 'delete users', guardName: 'web' },
  { name: 'restore users', guardName: 'web' },
  { name: 'force delete users', guardName: 'web' },
  { name: 'assign roles', guardName: 'web' },

  // Role permissions
  { name: 'view roles', guardName: 'web' },
  { name: 'create roles', guardName: 'web' },
  { name: 'edit roles', guardName: 'web' },
  { name: 'delete roles', guardName: 'web' },

  // Permission permissions
  { name: 'view permissions', guardName: 'web' },

  // Service permissions
  { name: 'view services', guardName: 'web' },
  { name: 'create services', guardName: 'web' },
  { name: 'edit services', guardName: 'web' },
  { name: 'delete services', guardName: 'web' },
  { name: 'restore services', guardName: 'web' },
  { name: 'force delete services', guardName: 'web' },

  // Plan permissions
  { name: 'view plans', guardName: 'web' },
  { name: 'create plans', guardName: 'web' },
  { name: 'edit plans', guardName: 'web' },
  { name: 'delete plans', guardName: 'web' },
  { name: 'restore plans', guardName: 'web' },
  { name: 'force delete plans', guardName: 'web' },

  // Member permissions
  { name: 'view members', guardName: 'web' },
  { name: 'create members', guardName: 'web' },
  { name: 'edit members', guardName: 'web' },
  { name: 'delete members', guardName: 'web' },
  { name: 'restore members', guardName: 'web' },
  { name: 'force delete members', guardName: 'web' },
  { name: 'import members', guardName: 'web' },
  { name: 'export members', guardName: 'web' },

  // Subscription permissions
  { name: 'view subscriptions', guardName: 'web' },
  { name: 'create subscriptions', guardName: 'web' },
  { name: 'edit subscriptions', guardName: 'web' },
  { name: 'delete subscriptions', guardName: 'web' },
  { name: 'restore subscriptions', guardName: 'web' },
  { name: 'force delete subscriptions', guardName: 'web' },
  { name: 'renew subscriptions', guardName: 'web' },

  // Invoice permissions
  { name: 'view invoices', guardName: 'web' },
  { name: 'create invoices', guardName: 'web' },
  { name: 'edit invoices', guardName: 'web' },
  { name: 'delete invoices', guardName: 'web' },
  { name: 'restore invoices', guardName: 'web' },
  { name: 'force delete invoices', guardName: 'web' },
  { name: 'view invoice pdf', guardName: 'web' },
  { name: 'download invoice pdf', guardName: 'web' },
  { name: 'record payment', guardName: 'web' },
  { name: 'refund payment', guardName: 'web' },

  // Enquiry permissions
  { name: 'view enquiries', guardName: 'web' },
  { name: 'create enquiries', guardName: 'web' },
  { name: 'edit enquiries', guardName: 'web' },
  { name: 'delete enquiries', guardName: 'web' },
  { name: 'restore enquiries', guardName: 'web' },
  { name: 'force delete enquiries', guardName: 'web' },

  // Follow-up permissions
  { name: 'view follow-ups', guardName: 'web' },
  { name: 'create follow-ups', guardName: 'web' },
  { name: 'edit follow-ups', guardName: 'web' },
  { name: 'delete follow-ups', guardName: 'web' },
  { name: 'restore follow-ups', guardName: 'web' },
  { name: 'force delete follow-ups', guardName: 'web' },

  // Expense permissions
  { name: 'view expenses', guardName: 'web' },
  { name: 'create expenses', guardName: 'web' },
  { name: 'edit expenses', guardName: 'web' },
  { name: 'delete expenses', guardName: 'web' },
  { name: 'restore expenses', guardName: 'web' },
  { name: 'force delete expenses', guardName: 'web' },

  // Attendance permissions
  { name: 'view attendances', guardName: 'web' },
  { name: 'create attendances', guardName: 'web' },
  { name: 'edit attendances', guardName: 'web' },
  { name: 'delete attendances', guardName: 'web' },
  { name: 'restore attendances', guardName: 'web' },
  { name: 'force delete attendances', guardName: 'web' },

  // Staff attendance permissions
  { name: 'view staff attendances', guardName: 'web' },
  { name: 'create staff attendances', guardName: 'web' },
  { name: 'edit staff attendances', guardName: 'web' },
  { name: 'delete staff attendances', guardName: 'web' },
  { name: 'restore staff attendances', guardName: 'web' },
  { name: 'force delete staff attendances', guardName: 'web' },

  // Staff leave permissions
  { name: 'view staff leaves', guardName: 'web' },
  { name: 'create staff leaves', guardName: 'web' },
  { name: 'edit staff leaves', guardName: 'web' },
  { name: 'delete staff leaves', guardName: 'web' },
  { name: 'restore staff leaves', guardName: 'web' },
  { name: 'force delete staff leaves', guardName: 'web' },

  // Staff activity permissions
  { name: 'view staff activities', guardName: 'web' },

  // Communication permissions
  { name: 'view communication templates', guardName: 'web' },
  { name: 'create communication templates', guardName: 'web' },
  { name: 'edit communication templates', guardName: 'web' },
  { name: 'delete communication templates', guardName: 'web' },
  { name: 'restore communication templates', guardName: 'web' },
  { name: 'force delete communication templates', guardName: 'web' },
  { name: 'view communication deliveries', guardName: 'web' },

  // Settings permissions
  { name: 'view settings', guardName: 'web' },
  { name: 'edit settings', guardName: 'web' },

  // Analytics permissions
  { name: 'view analytics', guardName: 'web' },
];

const roles = [
  {
    name: 'super_admin',
    guardName: 'web',
    permissions: permissions.map((p) => p.name), // All permissions
  },
  {
    name: 'admin',
    guardName: 'web',
    permissions: [
      'view users',
      'create users',
      'edit users',
      'delete users',
      'restore users',
      'assign roles',
      'view roles',
      'view permissions',
      'view services',
      'create services',
      'edit services',
      'delete services',
      'restore services',
      'force delete services',
      'view plans',
      'create plans',
      'edit plans',
      'delete plans',
      'restore plans',
      'force delete plans',
      'view members',
      'create members',
      'edit members',
      'delete members',
      'restore members',
      'force delete members',
      'import members',
      'export members',
      'view subscriptions',
      'create subscriptions',
      'edit subscriptions',
      'delete subscriptions',
      'restore subscriptions',
      'force delete subscriptions',
      'renew subscriptions',
      'view invoices',
      'create invoices',
      'edit invoices',
      'delete invoices',
      'restore invoices',
      'force delete invoices',
      'view invoice pdf',
      'download invoice pdf',
      'record payment',
      'refund payment',
      'view enquiries',
      'create enquiries',
      'edit enquiries',
      'delete enquiries',
      'restore enquiries',
      'force delete enquiries',
      'view follow-ups',
      'create follow-ups',
      'edit follow-ups',
      'delete follow-ups',
      'restore follow-ups',
      'force delete follow-ups',
      'view expenses',
      'create expenses',
      'edit expenses',
      'delete expenses',
      'restore expenses',
      'force delete expenses',
      'view attendances',
      'create attendances',
      'edit attendances',
      'delete attendances',
      'restore attendances',
      'force delete attendances',
      'view staff attendances',
      'create staff attendances',
      'edit staff attendances',
      'delete staff attendances',
      'restore staff attendances',
      'force delete staff attendances',
      'view staff leaves',
      'create staff leaves',
      'edit staff leaves',
      'delete staff leaves',
      'restore staff leaves',
      'force delete staff leaves',
      'view staff activities',
      'view communication templates',
      'create communication templates',
      'edit communication templates',
      'delete communication templates',
      'restore communication templates',
      'force delete communication templates',
      'view communication deliveries',
      'view settings',
      'edit settings',
      'view analytics',
    ],
  },
  {
    name: 'manager',
    guardName: 'web',
    permissions: [
      'view users',
      'view roles',
      'view permissions',
      'view services',
      'create services',
      'edit services',
      'delete services',
      'restore services',
      'view plans',
      'create plans',
      'edit plans',
      'delete plans',
      'restore plans',
      'view members',
      'create members',
      'edit members',
      'delete members',
      'restore members',
      'import members',
      'export members',
      'view subscriptions',
      'create subscriptions',
      'edit subscriptions',
      'delete subscriptions',
      'restore subscriptions',
      'renew subscriptions',
      'view invoices',
      'create invoices',
      'edit invoices',
      'delete invoices',
      'restore invoices',
      'view invoice pdf',
      'download invoice pdf',
      'record payment',
      'view enquiries',
      'create enquiries',
      'edit enquiries',
      'delete enquiries',
      'restore enquiries',
      'view follow-ups',
      'create follow-ups',
      'edit follow-ups',
      'delete follow-ups',
      'restore follow-ups',
      'view expenses',
      'create expenses',
      'edit expenses',
      'delete expenses',
      'restore expenses',
      'view attendances',
      'create attendances',
      'edit attendances',
      'delete attendances',
      'restore attendances',
      'view staff attendances',
      'create staff attendances',
      'edit staff attendances',
      'delete staff attendances',
      'restore staff attendances',
      'view staff leaves',
      'create staff leaves',
      'edit staff leaves',
      'delete staff leaves',
      'restore staff leaves',
      'view staff activities',
      'view communication templates',
      'create communication templates',
      'edit communication templates',
      'delete communication templates',
      'restore communication templates',
      'view communication deliveries',
      'view settings',
      'view analytics',
    ],
  },
  {
    name: 'staff',
    guardName: 'web',
    permissions: [
      'view members',
      'create members',
      'edit members',
      'view subscriptions',
      'create subscriptions',
      'edit subscriptions',
      'renew subscriptions',
      'view invoices',
      'view invoice pdf',
      'download invoice pdf',
      'record payment',
      'view enquiries',
      'create enquiries',
      'edit enquiries',
      'view follow-ups',
      'create follow-ups',
      'edit follow-ups',
      'view expenses',
      'create expenses',
      'edit expenses',
      'view attendances',
      'create attendances',
      'view staff attendances',
      'create staff attendances',
      'view staff leaves',
      'create staff leaves',
      'view staff activities',
      'view communication templates',
      'view communication deliveries',
    ],
  },
  {
    name: 'trainer',
    guardName: 'web',
    permissions: [
      'view members',
      'view subscriptions',
      'view attendances',
      'create attendances',
      'view staff attendances',
      'create staff attendances',
    ],
  },
];

export async function seedRolesPermissions(prisma: PrismaClient) {
  console.log('  📋 Seeding roles & permissions...');

  // Create permissions
  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: {
        name_guardName: {
          name: perm.name,
          guardName: perm.guardName,
        },
      },
      update: {},
      create: perm,
    });
  }
  console.log(`    ✅ Created ${permissions.length} permissions`);

  // Create roles with permissions
  for (const roleData of roles) {
    const { permissions: permNames, ...role } = roleData;

    const createdRole = await prisma.role.upsert({
      where: {
        name_guardName: {
          name: role.name,
          guardName: role.guardName,
        },
      },
      update: {},
      create: role,
    });

    // Attach permissions
    const permRecords = await prisma.permission.findMany({
      where: {
        name: { in: permNames },
        guardName: role.guardName,
      },
    });

    await prisma.roleHasPermission.deleteMany({
      where: { roleId: createdRole.id },
    });

    for (const perm of permRecords) {
      await prisma.roleHasPermission.create({
        data: {
          roleId: createdRole.id,
          permissionId: perm.id,
        },
      });
    }
    console.log(`    ✅ Created role: ${role.name} with ${permNames.length} permissions`);
  }

  console.log('  📋 Roles & permissions seeded!');
}