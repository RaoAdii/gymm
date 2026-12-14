// Expenses seed (equivalent to ExpenseSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedExpenses(prisma: PrismaClient) {
  console.log('  💰 Seeding expenses...');

  const expenses = [
    // Paid expenses
    {
      name: 'Gym Equipment - Treadmills',
      amount: 15000.00,
      date: new Date('2024-01-15'),
      dueDate: new Date('2024-01-15'),
      paidAt: new Date('2024-01-15'),
      category: 'Equipment',
      status: 'PAID' as const,
      vendor: 'Fitness World Inc',
      notes: '5 commercial treadmills',
      paymentMethod: 'BANK_TRANSFER',
      paymentReference: 'TXN-001',
    },
    {
      name: 'Monthly Rent - January',
      amount: 8000.00,
      date: new Date('2024-01-01'),
      dueDate: new Date('2024-01-05'),
      paidAt: new Date('2024-01-03'),
      category: 'Rent',
      status: 'PAID' as const,
      vendor: 'Property Management LLC',
      notes: 'Gym space rent',
      paymentMethod: 'BANK_TRANSFER',
      paymentReference: 'TXN-002',
    },
    {
      name: 'Electricity Bill - January',
      amount: 2500.00,
      date: new Date('2024-01-10'),
      dueDate: new Date('2024-01-20'),
      paidAt: new Date('2024-01-18'),
      category: 'Utilities',
      status: 'PAID' as const,
      vendor: 'City Power Co',
      notes: 'Monthly electricity',
      paymentMethod: 'CARD',
      paymentReference: 'TXN-003',
    },
    {
      name: 'Water Bill - January',
      amount: 800.00,
      date: new Date('2024-01-12'),
      dueDate: new Date('2024-01-22'),
      paidAt: new Date('2024-01-20'),
      category: 'Utilities',
      status: 'PAID' as const,
      vendor: 'City Water Works',
      notes: 'Monthly water',
      paymentMethod: 'CARD',
      paymentReference: 'TXN-004',
    },
    {
      name: 'Staff Salaries - January',
      amount: 25000.00,
      date: new Date('2024-01-31'),
      dueDate: new Date('2024-01-31'),
      paidAt: new Date('2024-01-31'),
      category: 'Payroll',
      status: 'PAID' as const,
      vendor: 'Payroll Services Inc',
      notes: 'Monthly staff salaries',
      paymentMethod: 'BANK_TRANSFER',
      paymentReference: 'TXN-005',
    },
    {
      name: 'Marketing - Social Media Ads',
      amount: 3000.00,
      date: new Date('2024-02-01'),
      dueDate: new Date('2024-02-10'),
      paidAt: new Date('2024-02-05'),
      category: 'Marketing',
      status: 'PAID' as const,
      vendor: 'Meta Ads',
      notes: 'Facebook/Instagram ads for January',
      paymentMethod: 'CARD',
      paymentReference: 'TXN-006',
    },
    {
      name: 'Equipment Maintenance',
      amount: 1200.00,
      date: new Date('2024-02-15'),
      dueDate: new Date('2024-02-20'),
      paidAt: new Date('2024-02-18'),
      category: 'Maintenance',
      status: 'PAID' as const,
      vendor: 'FitTech Services',
      notes: 'Quarterly equipment maintenance',
      paymentMethod: 'CARD',
      paymentReference: 'TXN-007',
    },
    {
      name: 'Monthly Rent - February',
      amount: 8000.00,
      date: new Date('2024-02-01'),
      dueDate: new Date('2024-02-05'),
      paidAt: new Date('2024-02-03'),
      category: 'Rent',
      status: 'PAID' as const,
      vendor: 'Property Management LLC',
      notes: 'Gym space rent',
      paymentMethod: 'BANK_TRANSFER',
      paymentReference: 'TXN-008',
    },

    // Pending expenses (not yet paid)
    {
      name: 'Electricity Bill - February',
      amount: 2600.00,
      date: new Date('2024-02-10'),
      dueDate: new Date('2024-02-20'),
      category: 'Utilities',
      status: 'PENDING' as const,
      vendor: 'City Power Co',
      notes: 'Monthly electricity',
      paymentMethod: 'CARD',
    },
    {
      name: 'Water Bill - February',
      amount: 850.00,
      date: new Date('2024-02-12'),
      dueDate: new Date('2024-02-22'),
      category: 'Utilities',
      status: 'PENDING' as const,
      vendor: 'City Water Works',
      notes: 'Monthly water',
      paymentMethod: 'CARD',
    },
    {
      name: 'Staff Salaries - February',
      amount: 25000.00,
      date: new Date('2024-02-29'),
      dueDate: new Date('2024-02-29'),
      category: 'Payroll',
      status: 'PENDING' as const,
      vendor: 'Payroll Services Inc',
      notes: 'Monthly staff salaries',
      paymentMethod: 'BANK_TRANSFER',
    },
    {
      name: 'Monthly Rent - March',
      amount: 8000.00,
      date: new Date('2024-03-01'),
      dueDate: new Date('2024-03-05'),
      category: 'Rent',
      status: 'PENDING' as const,
      vendor: 'Property Management LLC',
      notes: 'Gym space rent',
      paymentMethod: 'BANK_TRANSFER',
    },
    {
      name: 'New Weight Set',
      amount: 5000.00,
      date: new Date('2024-03-10'),
      dueDate: new Date('2024-03-15'),
      category: 'Equipment',
      status: 'PENDING' as const,
      vendor: 'Iron Works',
      notes: 'Olympic weight set and plates',
      paymentMethod: 'BANK_TRANSFER',
    },
    {
      name: 'Insurance - Quarterly',
      amount: 4500.00,
      date: new Date('2024-03-15'),
      dueDate: new Date('2024-03-20'),
      category: 'Insurance',
      status: 'PENDING' as const,
      vendor: 'Secure Insurance Co',
      notes: 'Q1 liability insurance',
      paymentMethod: 'BANK_TRANSFER',
    },

    // Overdue expenses (past due, unpaid)
    {
      name: 'Internet & Phone - January',
      amount: 300.00,
      date: new Date('2024-01-05'),
      dueDate: new Date('2024-01-15'),
      category: 'Utilities',
      status: 'OVERDUE' as const,
      vendor: 'Telecom Provider',
      notes: 'Monthly internet & phone',
      paymentMethod: 'CARD',
    },
    {
      name: 'Cleaning Supplies',
      amount: 450.00,
      date: new Date('2024-01-20'),
      dueDate: new Date('2024-01-25'),
      category: 'Supplies',
      status: 'OVERDUE' as const,
      vendor: 'CleanPro',
      notes: 'Monthly cleaning supplies',
      paymentMethod: 'CASH',
    },
    {
      name: 'Software Subscription - CRM',
      amount: 500.00,
      date: new Date('2024-02-01'),
      dueDate: new Date('2024-02-10'),
      category: 'Software',
      status: 'OVERDUE' as const,
      vendor: 'GymSoft Inc',
      notes: 'Monthly CRM subscription',
      paymentMethod: 'CARD',
    },
  ];

  for (const expense of expenses) {
    await prisma.expense.upsert({
      where: {
        // Use a composite unique identifier
        name_date: {
          name: expense.name,
          date: expense.date,
        },
      },
      update: {},
      create: expense,
    });
  }

  // Since we don't have a unique constraint on name+date, let's handle differently
  // Delete and recreate for demo
  await prisma.expense.deleteMany({
    where: {
      name: { in: expenses.map((e) => e.name) },
    },
  });

  for (const expense of expenses) {
    await prisma.expense.create({
      data: expense,
    });
  }

  console.log(`    ✅ Seeded ${expenses.length} expenses`);
}