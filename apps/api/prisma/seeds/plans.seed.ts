// Plans seed (equivalent to PlanSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedPlans(prisma: PrismaClient) {
  console.log('  📋 Seeding plans...');

  // Get services
  const gymAccess = await prisma.service.findUnique({ where: { name: 'Gym Access' } });
  const personalTraining = await prisma.service.findUnique({ where: { name: 'Personal Training' } });
  const groupClasses = await prisma.service.findUnique({ where: { name: 'Group Classes' } });
  const swimmingPool = await prisma.service.findUnique({ where: { name: 'Swimming Pool' } });
  const saunaSteam = await prisma.service.findUnique({ where: { name: 'Sauna & Steam' } });
  const nutrition = await prisma.service.findUnique({ where: { name: 'Nutrition Counseling' } });
  const physiotherapy = await prisma.service.findUnique({ where: { name: 'Physiotherapy' } });

  const plans = [
    // Gym Access plans
    {
      serviceId: gymAccess!.id,
      name: 'Monthly Gym',
      code: 'GYM-MONTHLY',
      description: 'Monthly gym access',
      days: 30,
      amount: 50.00,
      status: 'ACTIVE' as const,
      sortOrder: 1,
    },
    {
      serviceId: gymAccess!.id,
      name: 'Quarterly Gym',
      code: 'GYM-QUARTERLY',
      description: 'Quarterly gym access (10% off)',
      days: 90,
      amount: 135.00,
      status: 'ACTIVE' as const,
      sortOrder: 2,
    },
    {
      serviceId: gymAccess!.id,
      name: 'Annual Gym',
      code: 'GYM-ANNUAL',
      description: 'Annual gym access (20% off)',
      days: 365,
      amount: 480.00,
      status: 'ACTIVE' as const,
      sortOrder: 3,
    },

    // Personal Training plans
    {
      serviceId: personalTraining!.id,
      name: 'PT - 4 Sessions',
      code: 'PT-4',
      description: '4 personal training sessions',
      days: 30,
      amount: 200.00,
      status: 'ACTIVE' as const,
      sortOrder: 10,
    },
    {
      serviceId: personalTraining!.id,
      name: 'PT - 8 Sessions',
      code: 'PT-8',
      description: '8 personal training sessions',
      days: 60,
      amount: 360.00,
      status: 'ACTIVE' as const,
      sortOrder: 11,
    },
    {
      serviceId: personalTraining!.id,
      name: 'PT - 12 Sessions',
      code: 'PT-12',
      description: '12 personal training sessions',
      days: 90,
      amount: 480.00,
      status: 'ACTIVE' as const,
      sortOrder: 12,
    },

    // Group Classes plans
    {
      serviceId: groupClasses!.id,
      name: 'Classes - Monthly',
      code: 'CLS-MONTHLY',
      description: 'Unlimited group classes for a month',
      days: 30,
      amount: 80.00,
      status: 'ACTIVE' as const,
      sortOrder: 20,
    },
    {
      serviceId: groupClasses!.id,
      name: 'Classes - Quarterly',
      code: 'CLS-QUARTERLY',
      description: 'Unlimited group classes for 3 months',
      days: 90,
      amount: 216.00,
      status: 'ACTIVE' as const,
      sortOrder: 21,
    },

    // Swimming Pool plans
    {
      serviceId: swimmingPool!.id,
      name: 'Pool - Monthly',
      code: 'POOL-MONTHLY',
      description: 'Monthly swimming pool access',
      days: 30,
      amount: 40.00,
      status: 'ACTIVE' as const,
      sortOrder: 30,
    },

    // Sauna & Steam plans
    {
      serviceId: saunaSteam!.id,
      name: 'Wellness - Monthly',
      code: 'WELL-MONTHLY',
      description: 'Monthly sauna & steam access',
      days: 30,
      amount: 30.00,
      status: 'ACTIVE' as const,
      sortOrder: 40,
    },

    // Nutrition Counseling plans
    {
      serviceId: nutrition!.id,
      name: 'Nutrition - Monthly',
      code: 'NUT-MONTHLY',
      description: 'Monthly nutrition counseling (4 sessions)',
      days: 30,
      amount: 150.00,
      status: 'ACTIVE' as const,
      sortOrder: 50,
    },

    // Physiotherapy plans
    {
      serviceId: physiotherapy!.id,
      name: 'Physio - 5 Sessions',
      code: 'PHYSIO-5',
      description: '5 physiotherapy sessions',
      days: 60,
      amount: 250.00,
      status: 'ACTIVE' as const,
      sortOrder: 60,
    },
    {
      serviceId: physiotherapy!.id,
      name: 'Physio - 10 Sessions',
      code: 'PHYSIO-10',
      description: '10 physiotherapy sessions',
      days: 120,
      amount: 450.00,
      status: 'ACTIVE' as const,
      sortOrder: 61,
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: {},
      create: plan,
    });
  }

  console.log(`    ✅ Seeded ${plans.length} plans`);
}