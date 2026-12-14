// Follow-ups seed (equivalent to FollowUpSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedFollowUps(prisma: PrismaClient) {
  console.log('  📞 Seeding follow-ups...');

  // Get enquiries
  const enquiries = await prisma.enquiry.findMany({
    orderBy: { date: 'asc' },
  });

  // Get staff users
  const staffUsers = await prisma.user.findMany({
    where: {
      email: { in: ['staff@gymie.local', 'trainer@gymie.local', 'manager@gymie.local'] },
    },
  });

  const followUps = [
    // Alex Turner (LEAD) - pending follow-ups
    {
      enquiryId: enquiries.find((e) => e.email === 'alex.turner@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-02'),
      method: 'CALL' as const,
      outcome: 'Left voicemail, will call back tomorrow',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-02T10:30:00'),
    },
    {
      enquiryId: enquiries.find((e) => e.email === 'alex.turner@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-05'),
      method: 'CALL' as const,
      outcome: 'Interested in gym + PT, sent pricing info',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-05T14:00:00'),
    },
    {
      enquiryId: enquiries.find((e) => e.email === 'alex.turner@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-10'),
      method: 'EMAIL' as const,
      outcome: 'Follow-up email sent with trial offer',
      status: 'PENDING' as const,
    },

    // Maria Garcia (FOLLOW_UP_SCHEDULED)
    {
      enquiryId: enquiries.find((e) => e.email === 'maria.garcia@example.com')!.id,
      userId: staffUsers[1]?.id,
      scheduleDate: new Date('2024-08-06'),
      method: 'WHATSAPP' as const,
      outcome: 'Shared class schedule, she will visit this week',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-06T11:00:00'),
    },
    {
      enquiryId: enquiries.find((e) => e.email === 'maria.garcia@example.com')!.id,
      userId: staffUsers[1]?.id,
      scheduleDate: new Date('2024-08-12'),
      method: 'IN_PERSON' as const,
      outcome: 'Scheduled gym tour for Saturday',
      status: 'PENDING' as const,
    },

    // Chris Lee (MEMBER) - converted
    {
      enquiryId: enquiries.find((e) => e.email === 'chris.lee@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-11'),
      method: 'IN_PERSON' as const,
      outcome: 'Gym tour completed, signed up for annual plan',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-11T16:00:00'),
    },

    // Priya Patel (LOST)
    {
      enquiryId: enquiries.find((e) => e.email === 'priya.patel@example.com')!.id,
      userId: staffUsers[2]?.id || staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-13'),
      method: 'CALL' as const,
      outcome: 'Price concern, offered discount but declined',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-13T09:30:00'),
    },
    {
      enquiryId: enquiries.find((e) => e.email === 'priya.patel@example.com')!.id,
      userId: staffUsers[2]?.id || staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-15'),
      method: 'EMAIL' as const,
      outcome: 'Sent final offer with 15% discount',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-15T15:00:00'),
    },

    // Kevin O'Connor (LEAD)
    {
      enquiryId: enquiries.find((e) => e.email === 'kevin.oconnor@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-16'),
      method: 'CALL' as const,
      outcome: 'Interested in all-access membership',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-16T13:00:00'),
    },
    {
      enquiryId: enquiries.find((e) => e.email === 'kevin.oconnor@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-19'),
      method: 'EMAIL' as const,
      outcome: 'Sent membership options',
      status: 'PENDING' as const,
    },

    // Nina Kumar (FOLLOW_UP_SCHEDULED)
    {
      enquiryId: enquiries.find((e) => e.email === 'nina.kumar@example.com')!.id,
      userId: staffUsers[1]?.id,
      scheduleDate: new Date('2024-08-19'),
      method: 'CALL' as const,
      outcome: 'Needs physio for knee rehab, referred to specialist',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-19T10:00:00'),
    },
    {
      enquiryId: enquiries.find((e) => e.email === 'nina.kumar@example.com')!.id,
      userId: staffUsers[1]?.id,
      scheduleDate: new Date('2024-08-22'),
      method: 'IN_PERSON' as const,
      outcome: 'Scheduled assessment with physio',
      status: 'PENDING' as const,
    },

    // Omar Hassan (LEAD)
    {
      enquiryId: enquiries.find((e) => e.email === 'omar.hassan@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-21'),
      method: 'CALL' as const,
      outcome: 'Wants to build muscle, suggested PT package',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-21T11:30:00'),
    },

    // Sofia Rossi (LOST)
    {
      enquiryId: enquiries.find((e) => e.email === 'sofia.rossi@example.com')!.id,
      userId: staffUsers[2]?.id || staffUsers[1]?.id,
      scheduleDate: new Date('2024-08-23'),
      method: 'CALL' as const,
      outcome: 'Joined competitor gym closer to home',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-23T14:30:00'),
    },

    // Liam Murphy (MEMBER) - converted
    {
      enquiryId: enquiries.find((e) => e.email === 'liam.murphy@example.com')!.id,
      userId: staffUsers[0]?.id,
      scheduleDate: new Date('2024-08-26'),
      method: 'IN_PERSON' as const,
      outcome: 'Corporate signup, annual gym + PT',
      status: 'DONE' as const,
      completedAt: new Date('2024-08-26T17:00:00'),
    },

    // Emma Thompson (LEAD)
    {
      enquiryId: enquiries.find((e) => e.email === 'emma.thompson@example.com')!.id,
      userId: staffUsers[1]?.id,
      scheduleDate: new Date('2024-08-29'),
      method: 'EMAIL' as const,
      outcome: 'Sent nutrition & physio packages info',
      status: 'PENDING' as const,
    },
  ];

  for (const fu of followUps) {
    await prisma.followUp.upsert({
      where: {
        id: -1, // This won't match, but we need a unique constraint
      },
      update: {},
      create: fu,
    });
  }

  // Since we don't have a natural unique key, let's use a different approach
  // Delete existing and recreate (for demo data)
  await prisma.followUp.deleteMany({
    where: {
      enquiryId: { in: enquiries.map((e) => e.id) },
    },
  });

  for (const fu of followUps) {
    await prisma.followUp.create({
      data: fu,
    });
  }

  console.log(`    ✅ Seeded ${followUps.length} follow-ups`);
}