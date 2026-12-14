// Invoice Transactions seed (equivalent to InvoiceTransactionSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedInvoiceTransactions(prisma: PrismaClient) {
  console.log('  💳 Seeding invoice transactions...');

  // Get paid/partial invoices
  const invoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['PAID', 'PARTIAL'] },
    },
  });

  const transactions = [];

  for (const invoice of invoices) {
    const paidAmount = Number(invoice.paidAmount);
    if (paidAmount <= 0) continue;

    // Create payment transaction(s)
    if (paidAmount === Number(invoice.totalAmount)) {
      // Full payment
      transactions.push({
        invoiceId: invoice.id,
        type: 'PAYMENT' as const,
        amount: paidAmount,
        occurredAt:
          invoice.paidAt || new Date(invoice.issuedAt!.getTime() + 2 * 24 * 60 * 60 * 1000),
        paymentMethod: invoice.paymentMethod || 'card',
        note: `Full payment for invoice ${invoice.number}`,
        referenceId: `TXN-${invoice.number}-001`,
        submissionKey: `sub_${invoice.number}`,
      });
    } else {
      // Partial payment
      transactions.push({
        invoiceId: invoice.id,
        type: 'PAYMENT' as const,
        amount: paidAmount,
        occurredAt:
          invoice.paidAt || new Date(invoice.issuedAt!.getTime() + 2 * 24 * 60 * 60 * 1000),
        paymentMethod: invoice.paymentMethod || 'cash',
        note: `Partial payment for invoice ${invoice.number}`,
        referenceId: `TXN-${invoice.number}-001`,
        submissionKey: `sub_${invoice.number}`,
      });
    }
  }

  // Add some refund transactions
  const refundInvoices = await prisma.invoice.findMany({
    where: { status: 'REFUND' },
  });

  for (const invoice of refundInvoices) {
    transactions.push({
      invoiceId: invoice.id,
      type: 'REFUND' as const,
      amount: Number(invoice.totalAmount),
      occurredAt: new Date(invoice.updatedAt.getTime() - 24 * 60 * 60 * 1000),
      paymentMethod: 'card',
      note: `Refund for invoice ${invoice.number}`,
      referenceId: `REF-${invoice.number}-001`,
      submissionKey: `ref_${invoice.number}`,
    });
  }

  for (const tx of transactions) {
    const existing = await prisma.invoiceTransaction.findFirst({
      where: {
        invoiceId: tx.invoiceId,
        type: tx.type,
        referenceId: tx.referenceId,
      },
    });

    if (!existing) {
      await prisma.invoiceTransaction.create({
        data: tx,
      });
    }
  }

  console.log(`    ✅ Seeded ${transactions.length} invoice transactions`);
}
