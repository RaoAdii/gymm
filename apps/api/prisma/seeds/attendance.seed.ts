// Attendance seed (equivalent to AttendanceSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedAttendance(prisma: PrismaClient) {
  console.log('  🏃 Seeding member attendances...');

  // Get active members
  const members = await prisma.member.findMany({
    where: { status: 'ACTIVE' },
    include: { subscriptions: { where: { status: 'ONGOING' } } },
  });

  // Get a staff user for check-in
  const staff = await prisma.user.findFirst({
    where: { email: 'staff@gymie.local' },
  });

  const attendances = [];

  // Generate attendance for the last 30 days
  for (const member of members) {
    if (member.subscriptions.length === 0) continue;

    const sub = member.subscriptions[0];
    const startDate = new Date('2024-07-15');
    const endDate = new Date('2024-08-14');

    // Random attendance ~3-4 times per week
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      // Skip weekends randomly (70% chance of attending on weekdays, 30% on weekends)
      const dayOfWeek = d.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const attendChance = isWeekend ? 0.3 : 0.6;

      if (Math.random() < attendChance) {
        const checkInHour = 6 + Math.floor(Math.random() * 12); // 6 AM - 6 PM
        const checkInMinute = Math.floor(Math.random() * 60);
        const checkInAt = new Date(d);
        checkInAt.setHours(checkInHour, checkInMinute, 0, 0);

        attendances.push({
          memberId: member.id,
          subscriptionId: sub.id,
          checkedInById: staff?.id,
          visitedOn: new Date(d),
          checkedInAt,
        });
      }
    }
  }

  // Insert in batches to avoid unique constraint issues
  for (const att of attendances) {
    try {
      await prisma.attendance.upsert({
        where: {
          memberId_visitedOn: {
            memberId: att.memberId,
            visitedOn: att.visitedOn,
          },
        },
        update: {},
        create: att,
      });
    } catch (e) {
      // Ignore duplicates
    }
  }

  console.log(`    ✅ Seeded ${attendances.length} member attendances`);
}