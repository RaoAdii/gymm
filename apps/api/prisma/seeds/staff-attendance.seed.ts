// Staff Attendance seed (equivalent to StaffAttendanceSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedStaffAttendance(prisma: PrismaClient) {
  console.log('  👮 Seeding staff attendances...');

  // Get staff users (non-admin)
  const staffUsers = await prisma.user.findMany({
    where: {
      email: { in: ['staff@gymie.local', 'trainer@gymie.local', 'manager@gymie.local'] },
    },
  });

  const checker = await prisma.user.findFirst({
    where: { email: 'admin@gymie.local' },
  });

  const attendances = [];

  // Generate attendance for the last 30 days
  const startDate = new Date('2024-07-15');
  const endDate = new Date('2024-08-14');

  for (const staff of staffUsers) {
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      // Staff work weekdays mostly
      const dayOfWeek = d.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const attendChance = isWeekend ? 0.2 : 0.9;

      if (Math.random() < attendChance) {
        const checkInHour = 8 + Math.floor(Math.random() * 2); // 8-9 AM
        const checkInMinute = Math.floor(Math.random() * 60);
        const checkInAt = new Date(d);
        checkInAt.setHours(checkInHour, checkInMinute, 0, 0);

        attendances.push({
          staffId: staff.id,
          checkedInById: checker?.id,
          visitedOn: new Date(d),
          checkedInAt,
        });
      }
    }
  }

  for (const att of attendances) {
    try {
      await prisma.staffAttendance.upsert({
        where: {
          staffId_visitedOn: {
            staffId: att.staffId,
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

  console.log(`    ✅ Seeded ${attendances.length} staff attendances`);
}