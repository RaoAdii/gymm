// Main seed entry point
import { PrismaClient } from '@prisma/client';
import { seedRolesPermissions } from './seeds/roles-permissions.seed';
import { seedWorld } from './seeds/world.seed';
import { seedUsers } from './seeds/users.seed';
import { seedServices } from './seeds/services.seed';
import { seedPlans } from './seeds/plans.seed';
import { seedMembers } from './seeds/members.seed';
import { seedSubscriptions } from './seeds/subscriptions.seed';
import { seedInvoices } from './seeds/invoices.seed';
import { seedInvoiceTransactions } from './seeds/invoice-transactions.seed';
import { seedEnquiries } from './seeds/enquiries.seed';
import { seedFollowUps } from './seeds/follow-ups.seed';
import { seedExpenses } from './seeds/expenses.seed';
import { seedAttendance } from './seeds/attendance.seed';
import { seedStaffAttendance } from './seeds/staff-attendance.seed';
import { seedStaffLeaves } from './seeds/staff-leaves.seed';
import { seedDashboardDemo } from './seeds/dashboard-demo.seed';
import { seedCommunicationTemplates } from './seeds/communication-templates.seed';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Core auth and world data are required for every installation.
  await seedRolesPermissions(prisma);
  await seedWorld(prisma);

  const demoSeedEnabled =
    process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_LOGIN === 'true';
  if (demoSeedEnabled) {
    // Demo accounts and related fixtures are opt-in and must stay out of production.
    await seedUsers(prisma);

    // Business demo data
    await seedServices(prisma);
    await seedPlans(prisma);
    await seedMembers(prisma);
    await seedSubscriptions(prisma);
    await seedInvoices(prisma);
    await seedInvoiceTransactions(prisma);
    await seedEnquiries(prisma);
    await seedFollowUps(prisma);
    await seedExpenses(prisma);

    // Attendance & staff
    await seedAttendance(prisma);
    await seedStaffAttendance(prisma);
    await seedStaffLeaves(prisma);

    // Communications and dashboard demo data
    await seedCommunicationTemplates(prisma);
    await seedDashboardDemo(prisma);
  } else {
    console.log(
      '  ⏭️ Demo accounts and sample data skipped because ENABLE_DEMO_LOGIN is not true.'
    );
  }

  console.log('✅ Database seed completed!');
}

main()
  .catch(e => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
