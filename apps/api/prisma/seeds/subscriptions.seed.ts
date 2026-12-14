// Subscriptions seed (equivalent to SubscriptionSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedSubscriptions(prisma: PrismaClient) {
  console.log('  📅 Seeding subscriptions...');

  // Get members
  const members = await prisma.member.findMany({
    where: { code: { startsWith: 'MEM-' } },
    orderBy: { code: 'asc' },
  });

  // Get plans
  const plans = await prisma.plan.findMany({
    where: { code: { in: ['GYM-MONTHLY', 'GYM-QUARTERLY', 'GYM-ANNUAL', 'PT-4', 'PT-8', 'CLS-MONTHLY', 'POOL-MONTHLY'] } },
  });

  const planMap = new Map(plans.map((p) => [p.code, p]));

  const subscriptions = [
    // John Doe - Active Annual Gym
    {
      memberId: members[0].id,
      planId: planMap.get('GYM-ANNUAL')!.id,
      startDate: new Date('2024-01-15'),
      endDate: new Date('2025-01-14'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 480.00,
    },
    // Jane Smith - Active Quarterly Gym + PT
    {
      memberId: members[1].id,
      planId: planMap.get('GYM-QUARTERLY')!.id,
      startDate: new Date('2024-02-20'),
      endDate: new Date('2024-05-19'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 135.00,
    },
    {
      memberId: members[1].id,
      planId: planMap.get('PT-8')!.id,
      startDate: new Date('2024-02-20'),
      endDate: new Date('2024-04-19'),
      status: 'ONGOING' as const,
      autoRenew: false,
      subscriptionFee: 360.00,
    },
    // Mike Johnson - Active Monthly Gym
    {
      memberId: members[2].id,
      planId: planMap.get('GYM-MONTHLY')!.id,
      startDate: new Date('2024-03-10'),
      endDate: new Date('2024-04-09'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 50.00,
    },
    // Sarah Williams - Active Monthly Gym + Classes
    {
      memberId: members[3].id,
      planId: planMap.get('GYM-MONTHLY')!.id,
      startDate: new Date('2024-04-05'),
      endDate: new Date('2024-05-04'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 50.00,
    },
    {
      memberId: members[3].id,
      planId: planMap.get('CLS-MONTHLY')!.id,
      startDate: new Date('2024-04-05'),
      endDate: new Date('2024-05-04'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 80.00,
    },
    // David Brown - Expired (inactive member)
    {
      memberId: members[4].id,
      planId: planMap.get('GYM-MONTHLY')!.id,
      startDate: new Date('2023-11-01'),
      endDate: new Date('2023-11-30'),
      status: 'EXPIRED' as const,
      autoRenew: false,
      subscriptionFee: 50.00,
    },
    // Emily Davis - Active Monthly Gym
    {
      memberId: members[5].id,
      planId: planMap.get('GYM-MONTHLY')!.id,
      startDate: new Date('2024-05-20'),
      endDate: new Date('2024-06-19'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 50.00,
    },
    // Robert Wilson - Active Monthly Gym + Pool
    {
      memberId: members[6].id,
      planId: planMap.get('GYM-MONTHLY')!.id,
      startDate: new Date('2024-06-15'),
      endDate: new Date('2024-07-14'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 50.00,
    },
    {
      memberId: members[6].id,
      planId: planMap.get('POOL-MONTHLY')!.id,
      startDate: new Date('2024-06-15'),
      endDate: new Date('2024-07-14'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 40.00,
    },
    // Lisa Anderson - Active Quarterly Gym
    {
      memberId: members[7].id,
      planId: planMap.get('GYM-QUARTERLY')!.id,
      startDate: new Date('2024-07-10'),
      endDate: new Date('2024-10-08'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 135.00,
    },
    // James Taylor - Active Monthly Gym
    {
      memberId: members[8].id,
      planId: planMap.get('GYM-MONTHLY')!.id,
      startDate: new Date('2024-08-01'),
      endDate: new Date('2024-08-31'),
      status: 'ONGOING' as const,
      autoRenew: true,
      subscriptionFee: 50.00,
    },
    // Amanda Thomas - Expired (archived member)
    {
      memberId: members[9].id,
      planId: planMap.get('GYM-ANNUAL')!.id,
      startDate: new Date('2023-08-15'),
      endDate: new Date('2024-08-14'),
      status: 'EXPIRED' as const,
      autoRenew: false,
      subscriptionFee: 480.00,
    },
    // Upcoming subscription (for testing upcoming status)
    {
      memberId: members[0].id,
      planId: planMap.get('PT-4')!.id,
      startDate: new Date('2025-01-15'),
      endDate: new Date('2025-02-14'),
      status: 'UPCOMING' as const,
      autoRenew: false,
      subscriptionFee: 200.00,
    },
    // Expiring soon subscription (for testing expiring status)
    {
      memberId: members[2].id,
      planId: planMap.get('PT-4')!.id,
      startDate: new Date('2024-11-01'),
      endDate: new Date('2024-11-30'),
      status: 'EXPIRING' as const,
      autoRenew: false,
      subscriptionFee: 200.00,
    },
    // Renewed subscription (for testing renewed status)
    {
      memberId: members[5].id,
      planId: planMap.get('PT-4')!.id,
      startDate: new Date('2024-06-20'),
      endDate: new Date('2024-07-19'),
      status: 'RENEWED' as const,
      autoRenew: false,
      subscriptionFee: 200.00,
    },
  ];

  for (const sub of subscriptions) {
    await prisma.subscription.upsert({
      where: {
        memberId_planId_startDate: {
          memberId: sub.memberId,
          planId: sub.planId,
          startDate: sub.startDate,
        },
      },
      update: {},
      create: sub,
    });
  }

  console.log(`    ✅ Seeded ${subscriptions.length} subscriptions`);
}