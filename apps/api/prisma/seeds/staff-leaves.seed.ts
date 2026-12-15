// Staff Leaves seed (equivalent to StaffLeaveSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedStaffLeaves(prisma: PrismaClient) {
  console.log('  🏖️ Seeding staff leaves...');

  // Get staff users
  const staffUsers = await prisma.user.findMany({
    where: {
      email: { in: ['staff@gymm.local', 'trainer@gymm.local', 'manager@gymm.local'] },
    },
  });

  const reviewer = await prisma.user.findFirst({
    where: { email: 'admin@gymm.local' },
  });

  const leaves = [
    // Staff user leaves
    {
      staffId: staffUsers.find((u) => u.email === 'staff@gymm.local')!.id,
      type: 'ANNUAL' as const,
      startDate: new Date('2024-07-20'),
      endDate: new Date('2024-07-26'),
      reason: 'Summer vacation',
      status: 'approved',
      reviewedById: reviewer?.id,
      reviewedAt: new Date('2024-07-15'),
      reviewNote: 'Approved',
    },
    {
      staffId: staffUsers.find((u) => u.email === 'staff@gymm.local')!.id,
      type: 'SICK' as const,
      startDate: new Date('2024-08-05'),
      endDate: new Date('2024-08-05'),
      reason: 'Flu',
      status: 'approved',
      reviewedById: reviewer?.id,
      reviewedAt: new Date('2024-08-05'),
      reviewNote: 'Approved - get well soon',
    },
    // Trainer leaves
    {
      staffId: staffUsers.find((u) => u.email === 'trainer@gymm.local')!.id,
      type: 'ANNUAL' as const,
      startDate: new Date('2024-08-10'),
      endDate: new Date('2024-08-16'),
      reason: 'Family vacation',
      status: 'pending',
    },
    {
      staffId: staffUsers.find((u) => u.email === 'trainer@gymm.local')!.id,
      type: 'CASUAL' as const,
      startDate: new Date('2024-07-15'),
      endDate: new Date('2024-07-15'),
      reason: 'Personal appointment',
      status: 'approved',
      reviewedById: reviewer?.id,
      reviewedAt: new Date('2024-07-14'),
    },
    // Manager leaves
    {
      staffId: staffUsers.find((u) => u.email === 'manager@gymm.local')!.id,
      type: 'ANNUAL' as const,
      startDate: new Date('2024-09-01'),
      endDate: new Date('2024-09-10'),
      reason: 'Annual leave',
      status: 'pending',
    },
    {
      staffId: staffUsers.find((u) => u.email === 'manager@gymm.local')!.id,
      type: 'MATERNITY' as const,
      startDate: new Date('2024-10-01'),
      endDate: new Date('2025-01-01'),
      reason: 'Maternity leave',
      status: 'approved',
      reviewedById: reviewer?.id,
      reviewedAt: new Date('2024-08-01'),
      reviewNote: 'Approved - congratulations!',
    },
    // Cancelled leave
    {
      staffId: staffUsers.find((u) => u.email === 'staff@gymm.local')!.id,
      type: 'SICK' as const,
      startDate: new Date('2024-06-20'),
      endDate: new Date('2024-06-22'),
      reason: 'Food poisoning',
      status: 'cancelled',
      reviewedById: reviewer?.id,
      reviewedAt: new Date('2024-06-19'),
      cancelledById: reviewer?.id,
      cancelledAt: new Date('2024-06-19'),
      cancellationReason: 'Feeling better, cancelled leave',
    },
  ];

  for (const leave of leaves) {
    await prisma.staffLeave.upsert({
      where: {
        // No natural unique key, use composite
        id: -1,
      },
      update: {},
      create: leave,
    });
  }

  // Clean up and recreate for demo
  await prisma.staffLeave.deleteMany({
    where: {
      staffId: { in: staffUsers.map((u) => u.id) },
    },
  });

  for (const leave of leaves) {
    await prisma.staffLeave.create({
      data: leave,
    });
  }

  console.log(`    ✅ Seeded ${leaves.length} staff leaves`);
}