// Invoices seed (equivalent to InvoiceSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedInvoices(prisma: PrismaClient) {
  console.log('  🧾 Seeding invoices...');

  // Get subscriptions with member and plan
  const subscriptions = await prisma.subscription.findMany({
    include: { member: true, plan: true },
    orderBy: { startDate: 'asc' },
  });

  // Create invoices for each subscription
  const invoices = [];

  for (const sub of subscriptions) {
    const invoiceNumber = `INV-${sub.startDate.getFullYear()}-${String(sub.id).padStart(4, '0')}`;
    const issueDate = sub.startDate;
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + 7); // Due in 7 days

    // Calculate amounts
    const subFee = Number(sub.subscriptionFee);
    const tax = subFee * 0.18; // 18% tax
    const discount = subFee * 0.05; // 5% discount
    const totalAmount = subFee + tax - discount;
    const paidAmount = 0; // Will be updated by transactions
    const dueAmount = totalAmount;

    let status: 'ISSUED' | 'PAID' | 'PARTIAL' | 'OVERDUE' | 'REFUND' | 'CANCELLED' = 'ISSUED';

    // Set status based on subscription status and dates
    const today = new Date();
    if (sub.status === 'EXPIRED' || sub.status === 'RENEWED') {
      if (paidAmount >= totalAmount) {
        status = 'PAID';
      } else if (paidAmount > 0) {
        status = 'PARTIAL';
      } else if (dueDate < today) {
        status = 'OVERDUE';
      }
    } else if (sub.status === 'EXPIRING') {
      if (paidAmount >= totalAmount) {
        status = 'PAID';
      } else if (dueDate < today) {
        status = 'OVERDUE';
      }
    }

    // Some invoices are paid
    let actualPaidAmount = paidAmount;
    let actualDueAmount = dueAmount;
    let actualStatus = status;
    let paidAt: Date | null = null;

    // Mark some as paid
    if (sub.member.code === 'MEM-001' || sub.member.code === 'MEM-002' || sub.member.code === 'MEM-003') {
      actualPaidAmount = totalAmount;
      actualDueAmount = 0;
      actualStatus = 'PAID';
      paidAt = new Date(issueDate.getTime() + 2 * 24 * 60 * 60 * 1000); // Paid 2 days after issue
    } else if (sub.member.code === 'MEM-004') {
      actualPaidAmount = totalAmount / 2;
      actualDueAmount = totalAmount / 2;
      actualStatus = 'PARTIAL';
    } else if (sub.status === 'EXPIRED' && sub.member.code !== 'MEM-001' && sub.member.code !== 'MEM-002' && sub.member.code !== 'MEM-003') {
      if (dueDate < today) {
        actualStatus = 'OVERDUE';
      }
    }

    invoices.push({
      number: invoiceNumber,
      subscriptionId: sub.id,
      memberId: sub.memberId,
      date: issueDate,
      dueDate,
      paymentMethod: actualStatus === 'PAID' ? 'card' : null,
      discount: 5.00,
      tax,
      discountAmount: discount,
      discountNote: 'Early bird discount',
      paidAmount: actualPaidAmount,
      totalAmount,
      dueAmount: actualDueAmount,
      subscriptionFee: subFee,
      status: actualStatus,
      issuedAt: issueDate,
      paidAt,
    });
  }

  for (const invoice of invoices) {
    await prisma.invoice.upsert({
      where: { number: invoice.number },
      update: {},
      create: invoice,
    });
  }

  console.log(`    ✅ Seeded ${invoices.length} invoices`);
}