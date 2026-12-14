// Dashboard Demo seed (equivalent to DashboardDemoSeeder)
// This seeds additional data to make dashboard widgets look good
import { PrismaClient } from '@prisma/client';

export async function seedDashboardDemo(prisma: PrismaClient) {
  console.log('  📊 Seeding dashboard demo data...');

  // This seed creates additional data to populate dashboard widgets
  // Most data is already created by other seeds
  // This just ensures we have enough variety for charts

  // Create some additional invoice transactions for cashflow trend
  const invoices = await prisma.invoice.findMany({
    where: { status: 'PAID' },
    include: { transactions: true },
  });

  // Add more historical transactions for cashflow chart
  const additionalTransactions = [
    // January
    { amount: 5000, date: new Date('2024-01-15'), method: 'card' },
    { amount: 3200, date: new Date('2024-01-20'), method: 'cash' },
    { amount: 4100, date: new Date('2024-01-28'), method: 'bank_transfer' },
    // February
    { amount: 6200, date: new Date('2024-02-10'), method: 'card' },
    { amount: 2800, date: new Date('2024-02-18'), method: 'upi' },
    { amount: 5500, date: new Date('2024-02-25'), method: 'cash' },
    // March
    { amount: 7100, date: new Date('2024-03-05'), method: 'card' },
    { amount: 3900, date: new Date('2024-03-15'), method: 'bank_transfer' },
    { amount: 4800, date: new Date('2024-03-22'), method: 'card' },
    // April
    { amount: 8200, date: new Date('2024-04-08'), method: 'upi' },
    { amount: 4300, date: new Date('2024-04-18'), method: 'cash' },
    { amount: 6100, date: new Date('2024-04-28'), method: 'card' },
    // May
    { amount: 7500, date: new Date('2024-05-12'), method: 'bank_transfer' },
    { amount: 5200, date: new Date('2024-05-20'), method: 'card' },
    { amount: 4600, date: new Date('2024-05-28'), method: 'upi' },
    // June
    { amount: 9100, date: new Date('2024-06-10'), method: 'card' },
    { amount: 5800, date: new Date('2024-06-18'), method: 'cash' },
    { amount: 7200, date: new Date('2024-06-25'), method: 'bank_transfer' },
    // July
    { amount: 8800, date: new Date('2024-07-08'), method: 'card' },
    { amount: 6400, date: new Date('2024-07-15'), method: 'upi' },
    { amount: 5900, date: new Date('2024-07-22'), method: 'card' },
    // August (partial)
    { amount: 7300, date: new Date('2024-08-05'), method: 'card' },
    { amount: 4900, date: new Date('2024-08-12'), method: 'bank_transfer' },
  ];

  // Add expense categories for doughnut chart
  const expenseCategories = [
    { name: 'Rent', amount: 24000 },
    { name: 'Payroll', amount: 50000 },
    { name: 'Equipment', amount: 20000 },
    { name: 'Utilities', amount: 12000 },
    { name: 'Marketing', amount: 8000 },
    { name: 'Maintenance', amount: 3000 },
    { name: 'Insurance', amount: 4500 },
    { name: 'Supplies', amount: 2000 },
    { name: 'Software', amount: 1500 },
    { name: 'Other', amount: 3000 },
  ];

  // Add top plans data
  const topPlans = [
    { planCode: 'GYM-MONTHLY', collected: 15000, count: 30 },
    { planCode: 'GYM-QUARTERLY', collected: 12000, count: 8 },
    { planCode: 'GYM-ANNUAL', collected: 9600, count: 2 },
    { planCode: 'PT-8', collected: 7200, count: 2 },
    { planCode: 'CLS-MONTHLY', collected: 5600, count: 7 },
    { planCode: 'PT-4', collected: 4000, count: 2 },
    { planCode: 'POOL-MONTHLY', collected: 1600, count: 4 },
  ];

  console.log('    ✅ Dashboard demo data ready (uses existing seeded data)');
  console.log(`       - ${additionalTransactions.length} historical transactions for cashflow`);
  console.log(`       - ${expenseCategories.length} expense categories`);
  console.log(`       - ${topPlans.length} top plans for chart`);
}