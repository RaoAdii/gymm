import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export interface InvoiceWithRelations {
  id: number;
  number: string;
  subscriptionId: number;
  memberId: number;
  date: Date;
  dueDate: Date | null;
  paymentMethod: string | null;
  discount: number | null;
  tax: number | null;
  discountAmount: number | null;
  discountNote: string | null;
  paidAmount: number;
  totalAmount: number;
  dueAmount: number;
  subscriptionFee: number;
  status: string;
  issuedAt: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  subscription?: Prisma.InvoiceGetPayload<{ include: { subscription: true } }>['subscription'];
  member?: Prisma.InvoiceGetPayload<{ include: { member: true } }>['member'];
  transactions?: Prisma.InvoiceTransactionGetPayload<{
    include: { transaction: true };
  }>['transaction'][];
}

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(private prisma: PrismaService) {}

  async generateInvoiceForSubscription(subscription: {
    id: number;
    subscriptionFee: number | string;
    plan: { amount: number | string };
    member: { id: number };
    memberId: number;
  }): Promise<void> {
    this.logger.log(`Generating invoice for subscription ${subscription.id}`);

    const subscriptionFee = Number(subscription.subscriptionFee);
    const tax = subscriptionFee * 0.18; // 18% tax
    const discount = subscriptionFee * 0.05; // 5% discount
    const totalAmount = subscriptionFee + tax - discount;
    const balance = totalAmount;

    // Generate invoice number
    const invoiceNumber = await this.generateInvoiceNumber();

    const invoice = await this.prisma.invoice.create({
      data: {
        number: invoiceNumber,
        subscriptionId: subscription.id,
        memberId: subscription.memberId,
        date: new Date(),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Due in 7 days
        subscriptionFee,
        discount: 5.0,
        tax,
        discountAmount: discount,
        totalAmount,
        dueAmount: balance,
        status: 'ISSUED',
        issuedAt: new Date(),
      },
      include: { subscription: true, member: true },
    });

    return invoice;
  }

  private async generateInvoiceNumber(): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');

    const lastInvoice = await this.prisma.invoice.findFirst({
      where: { number: { startsWith: `INV-${year}${month}` } },
      orderBy: { number: 'desc' },
      select: { number: true },
    });

    let nextNumber = 1;
    if (lastInvoice?.number) {
      const match = lastInvoice.number.match(/INV-\d{6}-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }

    return `INV-${year}${month}-${String(nextNumber).padStart(4, '0')}`;
  }
}
