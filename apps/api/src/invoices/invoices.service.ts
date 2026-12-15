import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InvoiceStatus, InvoiceTransactionType, Prisma } from '@prisma/client';
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

type TrashedFilter = 'with' | 'only' | 'without';
type InvoicePayload = Prisma.InvoiceGetPayload<{
  include: {
    subscription: { include: { member: true; plan: true } };
  };
}>;
type TransactionPayload = Prisma.InvoiceTransactionGetPayload<object>;

export interface InvoiceIndexParams {
  q?: unknown;
  page?: unknown;
  per_page?: unknown;
  perPage?: unknown;
  sort?: unknown;
  trashed?: unknown;
  include?: unknown;
  filter?: unknown;
  [key: string]: unknown;
}

export interface InvoiceInput {
  subscription_id?: unknown;
  subscriptionId?: unknown;
  number?: unknown;
  date?: unknown;
  due_date?: unknown;
  dueDate?: unknown;
  payment_method?: unknown;
  paymentMethod?: unknown;
  status?: unknown;
  tax?: unknown;
  discount?: unknown;
  discount_amount?: unknown;
  discountAmount?: unknown;
  discount_note?: unknown;
  discountNote?: unknown;
  paid_amount?: unknown;
  paidAmount?: unknown;
  subscription_fee?: unknown;
  subscriptionFee?: unknown;
  [key: string]: unknown;
}

export interface TransactionInput {
  type?: unknown;
  amount?: unknown;
  occurred_at?: unknown;
  occurredAt?: unknown;
  payment_method?: unknown;
  paymentMethod?: unknown;
  note?: unknown;
  reference_id?: unknown;
  referenceId?: unknown;
}

const invoiceIncludes = {
  subscription: { include: { member: true, plan: true } },
} satisfies Prisma.InvoiceInclude;

const sortableFields: Record<string, keyof Prisma.InvoiceOrderByWithRelationInput> = {
  id: 'id',
  created_at: 'createdAt',
  createdAt: 'createdAt',
  date: 'date',
  due_date: 'dueDate',
  dueDate: 'dueDate',
};

const statusNames: Record<string, InvoiceStatus> = {
  issued: InvoiceStatus.ISSUED,
  paid: InvoiceStatus.PAID,
  partial: InvoiceStatus.PARTIAL,
  overdue: InvoiceStatus.OVERDUE,
  refund: InvoiceStatus.REFUND,
  cancelled: InvoiceStatus.CANCELLED,
};

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService
  ) {}

  async generateInvoiceForSubscription(
    subscription: Pick<Prisma.SubscriptionGetPayload<object>, 'id' | 'subscriptionFee' | 'memberId'>
  ): Promise<Prisma.InvoiceGetPayload<{ include: { subscription: true; member: true } }>> {
    const settings = await this.settingsService.get();
    const subscriptionFee = this.money(subscription.subscriptionFee, 'subscription_fee');
    const tax = this.roundMoney((subscriptionFee * this.configuredTaxRate(settings)) / 100);
    const date = this.startOfToday();
    const dueDate = new Date(date);
    dueDate.setUTCDate(dueDate.getUTCDate() + 7);
    return this.prisma.invoice.create({
      data: {
        number: await this.generateInvoiceNumber(),
        subscriptionId: subscription.id,
        memberId: subscription.memberId,
        date,
        dueDate,
        subscriptionFee,
        discount: null,
        discountAmount: null,
        tax,
        totalAmount: this.roundMoney(subscriptionFee + tax),
        paidAmount: 0,
        dueAmount: this.roundMoney(subscriptionFee + tax),
        status: InvoiceStatus.ISSUED,
        issuedAt: new Date(),
      },
      include: { subscription: true, member: true },
    });
  }

  async findAll(params: InvoiceIndexParams = {}) {
    const page = this.positiveInteger(params.page, 1, 'page');
    const perPage = Math.min(
      this.positiveInteger(params.per_page ?? params.perPage, 15, 'per_page'),
      100
    );
    const trashed = this.parseTrashed(params.trashed);
    this.validateIncludes(params.include);
    const filter = this.asRecord(params.filter, 'filter');
    const supportedFilters = new Set([
      'subscription_id',
      'status',
      'payment_method',
      'date',
      'due_date',
      'created_at',
      'createdAt',
    ]);
    if (Object.keys(filter).some(key => !supportedFilters.has(key))) {
      throw new BadRequestException('filter contains an unsupported field');
    }
    const where: Prisma.InvoiceWhereInput = {};

    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };

    const search = this.optionalString(params.q, 'q')?.trim();
    if (search) {
      where.OR = [{ number: { contains: search } }, { discountNote: { contains: search } }];
    }

    const subscriptionId = filter.subscription_id ?? params.subscription_id;
    if (subscriptionId !== undefined && subscriptionId !== '') {
      where.subscriptionId = BigInt(this.positiveInteger(subscriptionId, 0, 'subscription_id'));
    }

    const status = filter.status ?? params.status;
    if (status !== undefined && status !== '') {
      where.status = this.parseStatus(status);
    }

    const paymentMethod = filter.payment_method ?? params.payment_method;
    if (paymentMethod !== undefined && paymentMethod !== '') {
      where.paymentMethod = this.requiredString(paymentMethod, 'payment_method', 255);
    }

    for (const [key, column] of [
      ['date', 'date'],
      ['due_date', 'dueDate'],
      ['created_at', 'createdAt'],
      ['createdAt', 'createdAt'],
    ] as const) {
      const input = filter[key] ?? params[key];
      if (input !== undefined && input !== '') {
        where[column] = this.dateRange(input, key === 'created_at' || key === 'createdAt');
      }
    }

    const orderBy = this.parseSort(params.sort);
    const [rows, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: invoiceIncludes,
        orderBy,
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return {
      data: rows.map(row => this.mapInvoice(row as InvoicePayload)),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashedInput?: unknown) {
    const where: Prisma.InvoiceWhereInput = { id: BigInt(id) };
    const trashed = this.parseTrashed(trashedInput);
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    const invoice = await this.prisma.invoice.findFirst({
      where,
      include: invoiceIncludes,
    });
    if (!invoice) throw new NotFoundException(`Invoice with ID ${id} not found`);
    return this.mapInvoice(invoice as InvoicePayload);
  }

  async create(input: InvoiceInput, createdById?: unknown) {
    const subscriptionId = this.positiveInteger(
      input.subscription_id ?? input.subscriptionId,
      0,
      'subscription_id'
    );
    if (subscriptionId === 0) throw this.validationError('subscription_id', 'is required');
    this.assertNoDirectBalance(input);

    const subscription = await this.prisma.subscription.findFirst({
      where: { id: BigInt(subscriptionId), deletedAt: null },
      include: { plan: true },
    });
    if (!subscription)
      throw new NotFoundException(`Subscription with ID ${subscriptionId} not found`);

    const settings = await this.settingsService.get();
    const subscriptionFeeInput =
      input.subscription_fee !== undefined ? input.subscription_fee : input.subscriptionFee;
    const subscriptionFee =
      subscriptionFeeInput === undefined || subscriptionFeeInput === null
        ? this.money(subscription.subscriptionFee, 'subscription_fee')
        : this.money(subscriptionFeeInput, 'subscription_fee');
    const discount = this.configuredDiscount(input.discount, settings);
    const discountAmountInput =
      input.discount_amount !== undefined ? input.discount_amount : input.discountAmount;
    let discountAmount =
      discountAmountInput === undefined || discountAmountInput === null
        ? 0
        : this.money(discountAmountInput, 'discount_amount');
    if (discountAmount > subscriptionFee) {
      throw this.validationError('discount_amount', 'must not exceed subscription_fee');
    }
    if (discount > 0 && discountAmount === 0) {
      discountAmount = this.roundMoney((subscriptionFee * discount) / 100);
    }
    const taxRate = this.configuredTaxRate(settings);
    const tax = this.roundMoney((subscriptionFee * taxRate) / 100);
    const totalAmount = this.roundMoney(subscriptionFee + tax - discountAmount);
    const date = this.parseDate(input.date, 'date', true);
    const dueDateInput = input.due_date ?? input.dueDate;
    const dueDate = dueDateInput == null ? date : this.parseDate(dueDateInput, 'due_date', true);
    const requestedStatus =
      input.status === undefined || input.status === null
        ? InvoiceStatus.ISSUED
        : this.parseStatus(input.status);
    if (requestedStatus !== InvoiceStatus.ISSUED) {
      throw this.validationError('status', 'must be issued when an invoice is created');
    }

    const now = new Date();
    const number =
      input.number == null || input.number === ''
        ? await this.generateInvoiceNumber()
        : this.requiredString(input.number, 'number', 255);
    const percentage = discount || null;
    const amountDiscount = discountAmount || null;
    const paidAmountInput = input.paid_amount !== undefined ? input.paid_amount : input.paidAmount;
    const initialPaidAmount =
      paidAmountInput === undefined || paidAmountInput === null
        ? 0
        : this.money(paidAmountInput, 'paid_amount');
    if (initialPaidAmount > totalAmount) {
      throw this.validationError('paid_amount', 'must not exceed the invoice total');
    }
    const initialPaymentCreatedBy =
      createdById === undefined || createdById === null
        ? null
        : BigInt(this.positiveInteger(createdById, 0, 'created_by'));

    try {
      const invoice = await this.prisma.$transaction(async tx => {
        const created = await tx.invoice.create({
          data: {
            number,
            subscriptionId: BigInt(subscriptionId),
            memberId: subscription.memberId,
            date,
            dueDate,
            paymentMethod: this.nullableString(
              input.payment_method ?? input.paymentMethod,
              'payment_method',
              255
            ),
            discount: percentage,
            tax,
            discountAmount: amountDiscount,
            discountNote: this.nullableString(
              input.discount_note ?? input.discountNote,
              'discount_note',
              255
            ),
            subscriptionFee,
            totalAmount,
            paidAmount: 0,
            dueAmount: totalAmount,
            status: InvoiceStatus.ISSUED,
            issuedAt: now,
          },
          include: invoiceIncludes,
        });
        if (initialPaidAmount === 0) return created;

        await tx.invoiceTransaction.create({
          data: {
            invoiceId: created.id,
            type: InvoiceTransactionType.PAYMENT,
            amount: initialPaidAmount,
            occurredAt: now,
            paymentMethod: created.paymentMethod,
            note: 'Initial payment',
            createdById: initialPaymentCreatedBy,
            submissionKey: null,
          },
        });
        const totals = await this.ledgerTotals(created.id, tx);
        const ledger = this.calculateLedger(
          Number(created.totalAmount),
          totals.payments,
          totals.refunds,
          created.status,
          created.dueDate
        );
        return tx.invoice.update({
          where: { id: created.id },
          data: {
            paidAmount: ledger.paid,
            dueAmount: ledger.due,
            status: ledger.status,
            paidAt: ledger.status === InvoiceStatus.PAID ? now : null,
          },
          include: invoiceIncludes,
        });
      });
      return this.mapInvoice(invoice as InvoicePayload);
    } catch (error) {
      this.throwForUniqueConstraint(error, 'Invoice number or subscription already has an invoice');
      throw error;
    }
  }

  async update(id: number, input: InvoiceInput) {
    this.assertNoDirectBalance(input);
    const settings = await this.settingsService.get();
    try {
      return await this.prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${BigInt(id)} FOR UPDATE`;
        const existing = await tx.invoice.findFirst({
          where: { id: BigInt(id), deletedAt: null },
        });
        if (!existing) throw new NotFoundException(`Invoice with ID ${id} not found`);

        const data: Prisma.InvoiceUpdateInput = {};
        if (input.number !== undefined) {
          data.number = this.requiredString(input.number, 'number', 255);
        }
        if (input.date !== undefined) data.date = this.parseDate(input.date, 'date', true);
        const dueDate = this.inputValue(input, 'due_date', 'dueDate');
        if (dueDate !== undefined) {
          data.dueDate = dueDate === null ? null : this.parseDate(dueDate, 'due_date', true);
        }
        const paymentMethod = this.inputValue(input, 'payment_method', 'paymentMethod');
        if (paymentMethod !== undefined) {
          data.paymentMethod = this.nullableString(paymentMethod, 'payment_method', 255);
        }
        const discountNote = this.inputValue(input, 'discount_note', 'discountNote');
        if (discountNote !== undefined) {
          data.discountNote = this.nullableString(discountNote, 'discount_note', 255);
        }

        const hasDiscount = input.discount !== undefined;
        const discount = hasDiscount
          ? this.configuredDiscount(input.discount, settings)
          : Number(existing.discount ?? 0);
        const discountAmountInput = this.inputValue(input, 'discount_amount', 'discountAmount');
        let discountAmount =
          discountAmountInput === null
            ? 0
            : discountAmountInput !== undefined
              ? this.money(discountAmountInput, 'discount_amount')
              : Number(existing.discountAmount ?? 0);
        if (
          hasDiscount &&
          input.discount_amount === undefined &&
          input.discountAmount === undefined
        ) {
          discountAmount = this.roundMoney((Number(existing.subscriptionFee) * discount) / 100);
        }
        if (discountAmount > Number(existing.subscriptionFee)) {
          throw this.validationError('discount_amount', 'must not exceed subscription_fee');
        }

        if (hasDiscount || discountAmountInput !== undefined) {
          data.discount = discount || null;
          data.discountAmount = discountAmount || null;
        }

        const requestedStatus =
          input.status === undefined || input.status === null
            ? undefined
            : this.parseStatus(input.status);
        const isCancelling = requestedStatus === InvoiceStatus.CANCELLED;
        if (requestedStatus !== undefined && !isCancelling && requestedStatus !== existing.status) {
          throw this.validationError('status', 'is derived from invoice transactions');
        }
        if (isCancelling) {
          const transactions = await tx.invoiceTransaction.findMany({
            where: {
              invoiceId: BigInt(id),
              deletedAt: null,
              type: InvoiceTransactionType.PAYMENT,
            },
            select: { id: true },
            take: 1,
          });
          if (transactions.length > 0 || Number(existing.paidAmount) > 0) {
            throw this.validationError('status', 'an invoice with payments cannot be cancelled');
          }
          data.status = InvoiceStatus.CANCELLED;
        }

        const tax = this.roundMoney(
          (Number(existing.subscriptionFee) * this.configuredTaxRate(settings)) / 100
        );
        const totalAmount = this.roundMoney(
          Number(existing.subscriptionFee) + tax - discountAmount
        );
        if (totalAmount < Number(existing.paidAmount)) {
          throw this.validationError(
            'discount_amount',
            'cannot reduce the total below the paid balance'
          );
        }
        data.tax = tax;
        data.totalAmount = totalAmount;

        const payments = await this.ledgerTotals(BigInt(id), tx);
        const paidAmount = payments.payments - payments.refunds;
        if (paidAmount > totalAmount) {
          throw this.validationError(
            'discount_amount',
            'cannot reduce the total below the paid balance'
          );
        }
        const proposedDueDate =
          (data.dueDate as Date | null | undefined) === undefined
            ? existing.dueDate
            : (data.dueDate as Date | null);
        const ledger = this.calculateLedger(
          totalAmount,
          payments.payments,
          payments.refunds,
          data.status === InvoiceStatus.CANCELLED ? InvoiceStatus.CANCELLED : existing.status,
          proposedDueDate
        );
        data.paidAmount = ledger.paid;
        data.dueAmount = ledger.due;
        if (data.status !== InvoiceStatus.CANCELLED) data.status = ledger.status;

        const invoice = await tx.invoice.update({
          where: { id: BigInt(id) },
          data,
          include: invoiceIncludes,
        });
        return this.mapInvoice(invoice as InvoicePayload);
      });
    } catch (error) {
      this.throwForUniqueConstraint(error, 'Invoice number is already in use');
      throw error;
    }
  }

  async softDelete(id: number): Promise<void> {
    const result = await this.prisma.invoice.updateMany({
      where: { id: BigInt(id), deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException(`Invoice with ID ${id} not found`);
  }

  async restore(id: number) {
    const result = await this.prisma.invoice.updateMany({
      where: { id: BigInt(id), deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    if (result.count === 0) throw new NotFoundException(`Deleted invoice with ID ${id} not found`);
    return this.findOne(id);
  }

  async forceDelete(id: number): Promise<void> {
    const result = await this.prisma.invoice.deleteMany({
      where: { id: BigInt(id), deletedAt: { not: null } },
    });
    if (result.count === 0) throw new NotFoundException(`Deleted invoice with ID ${id} not found`);
  }

  async listTransactions(invoiceId: number, pageInput?: unknown, perPageInput?: unknown) {
    await this.requireInvoice(invoiceId);
    const page = this.positiveInteger(pageInput, 1, 'page');
    const perPage = Math.min(this.positiveInteger(perPageInput, 25, 'per_page'), 100);
    const where = { invoiceId: BigInt(invoiceId), deletedAt: null };
    const [rows, total] = await Promise.all([
      this.prisma.invoiceTransaction.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.invoiceTransaction.count({ where }),
    ]);
    return {
      data: rows.map(row => this.mapTransaction(row)),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async recordTransaction(
    invoiceId: number,
    input: TransactionInput,
    idempotencyKey?: unknown,
    createdById?: unknown
  ) {
    const type = this.parseTransactionType(input.type);
    const amount = this.money(input.amount, 'amount');
    if (amount <= 0) throw this.validationError('amount', 'must be greater than zero');
    const keyText =
      idempotencyKey === undefined
        ? null
        : this.requiredString(idempotencyKey, 'idempotency_key', 128);
    const submissionKey =
      keyText === null ? null : createHash('sha256').update(keyText).digest('hex');
    const occurredAtInput = input.occurred_at ?? input.occurredAt;
    const occurredAt =
      occurredAtInput === undefined
        ? new Date()
        : this.parseDateTime(occurredAtInput, 'occurred_at');
    const hasPaymentMethod =
      input.payment_method !== undefined || input.paymentMethod !== undefined;
    const paymentMethodInput =
      input.payment_method !== undefined ? input.payment_method : input.paymentMethod;
    const paymentMethod = hasPaymentMethod
      ? this.nullableString(paymentMethodInput, 'payment_method', 255)
      : null;
    const note = this.nullableText(input.note, 'note');
    const referenceId = this.nullableString(
      input.reference_id ?? input.referenceId,
      'reference_id',
      255
    );
    const userId =
      createdById === undefined || createdById === null
        ? null
        : BigInt(this.positiveInteger(createdById, 0, 'created_by'));

    try {
      return await this.prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${BigInt(invoiceId)} FOR UPDATE`;
        const invoice = await tx.invoice.findFirst({
          where: { id: BigInt(invoiceId), deletedAt: null },
        });
        if (!invoice) throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);
        const resolvedPaymentMethod = hasPaymentMethod ? paymentMethod : invoice.paymentMethod;

        if (submissionKey !== null) {
          const previous = await tx.invoiceTransaction.findFirst({
            where: { invoiceId: BigInt(invoiceId), submissionKey, deletedAt: null },
          });
          if (previous) {
            const same =
              previous.type === type &&
              Number(previous.amount) === amount &&
              previous.paymentMethod === resolvedPaymentMethod &&
              previous.note === note &&
              previous.referenceId === referenceId &&
              previous.createdById === userId &&
              (occurredAtInput === undefined ||
                previous.occurredAt.getTime() === occurredAt.getTime());
            if (!same) {
              throw this.validationError(
                'amount',
                'idempotency key was already used with different transaction data'
              );
            }
            return { data: this.mapTransaction(previous), replayed: true };
          }
        }

        const totals = await this.ledgerTotals(BigInt(invoiceId), tx);
        const paid = totals.payments - totals.refunds;
        if (type === InvoiceTransactionType.PAYMENT) {
          if (
            invoice.status === InvoiceStatus.CANCELLED ||
            invoice.status === InvoiceStatus.REFUND
          ) {
            throw this.validationError('amount', 'payments are not allowed for a closed invoice');
          }
          if (amount > Math.max(Number(invoice.totalAmount) - paid, 0)) {
            throw this.validationError('amount', 'exceeds the outstanding invoice balance');
          }
        } else if (amount > paid) {
          throw this.validationError('amount', 'exceeds the refundable paid balance');
        }

        const transaction = await tx.invoiceTransaction.create({
          data: {
            invoiceId: BigInt(invoiceId),
            type,
            amount,
            occurredAt,
            paymentMethod: resolvedPaymentMethod,
            note,
            referenceId,
            createdById: userId,
            submissionKey,
          },
        });
        const updatedTotals = await this.ledgerTotals(BigInt(invoiceId), tx);
        const ledger = this.calculateLedger(
          Number(invoice.totalAmount),
          updatedTotals.payments,
          updatedTotals.refunds,
          invoice.status,
          invoice.dueDate
        );
        await tx.invoice.update({
          where: { id: BigInt(invoiceId) },
          data: {
            paidAmount: ledger.paid,
            dueAmount: ledger.due,
            status: ledger.status,
            paidAt: ledger.status === InvoiceStatus.PAID ? occurredAt : null,
          },
        });
        return { data: this.mapTransaction(transaction), replayed: false };
      });
    } catch (error) {
      this.throwForUniqueConstraint(
        error,
        'Idempotency key conflicts with an existing transaction'
      );
      throw error;
    }
  }

  async deleteTransaction(invoiceId: number, transactionId: number): Promise<void> {
    await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${BigInt(invoiceId)} FOR UPDATE`;
      const invoice = await tx.invoice.findFirst({
        where: { id: BigInt(invoiceId), deletedAt: null },
      });
      if (!invoice) throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);
      const transaction = await tx.invoiceTransaction.findFirst({
        where: {
          id: BigInt(transactionId),
          invoiceId: BigInt(invoiceId),
          deletedAt: null,
        },
      });
      if (!transaction) throw new NotFoundException('Invoice transaction not found');
      await tx.invoiceTransaction.update({
        where: { id: BigInt(transactionId) },
        data: { deletedAt: new Date() },
      });
      const totals = await this.ledgerTotals(BigInt(invoiceId), tx);
      const ledger = this.calculateLedger(
        Number(invoice.totalAmount),
        totals.payments,
        totals.refunds,
        invoice.status,
        invoice.dueDate
      );
      await tx.invoice.update({
        where: { id: BigInt(invoiceId) },
        data: {
          paidAmount: ledger.paid,
          dueAmount: ledger.due,
          status: ledger.status,
          paidAt: ledger.status === InvoiceStatus.PAID ? invoice.paidAt : null,
        },
      });
    });
  }

  async renderPdf(invoiceId: number): Promise<{ bytes: Buffer; filename: string }> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: BigInt(invoiceId) },
      include: {
        subscription: {
          include: {
            member: true,
            plan: true,
          },
        },
      },
    });
    if (!invoice) throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);

    const missing: string[] = [];
    if (!invoice.number) missing.push('Invoice number');
    if (!invoice.date) missing.push('Invoice date');
    if (!invoice.subscription) missing.push('Subscription');
    if (!invoice.subscription?.member) missing.push('Member');
    if (Number(invoice.totalAmount) <= 0) missing.push('Total amount');
    if (missing.length) {
      throw new UnprocessableEntityException({
        message: 'Invoice can’t be generated.',
        missing,
      });
    }

    const element = this.createPdfElement(invoice as InvoicePayload);
    const bytes = await renderToBuffer(element as never);
    const normalized = this.mapInvoice(invoice as InvoicePayload);
    const safeNumber = normalized.number?.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-|-$/g, '');
    return {
      bytes: Buffer.from(bytes),
      filename: safeNumber ? `invoice-${safeNumber}.pdf` : 'invoice.pdf',
    };
  }

  private createPdfElement(invoice: InvoicePayload): unknown {
    const ReactElement = Symbol.for('react.element');
    const createElement = (
      type: unknown,
      props: Record<string, unknown> | null,
      ...children: unknown[]
    ) => ({
      $$typeof: ReactElement,
      type,
      key: null,
      ref: null,
      props: {
        ...(props ?? {}),
        ...(children.length ? { children: children.length === 1 ? children[0] : children } : {}),
      },
      _owner: null,
    });
    const styles = StyleSheet.create({
      page: { padding: 38, fontSize: 10, fontFamily: 'Helvetica', color: '#222' },
      title: { fontSize: 22, marginBottom: 22 },
      section: { marginBottom: 14 },
      row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
      muted: { color: '#666' },
      divider: { borderBottomWidth: 1, borderBottomColor: '#bbb', marginVertical: 10 },
    });
    const member = invoice.subscription.member;
    const plan = invoice.subscription.plan;
    const rows = [
      ['Subscription fee', this.formatMoney(invoice.subscriptionFee)],
      ['Tax', this.formatMoney(invoice.tax)],
      ['Discount', this.formatMoney(invoice.discountAmount)],
      ['Total', this.formatMoney(invoice.totalAmount)],
      ['Paid', this.formatMoney(invoice.paidAmount)],
      ['Balance due', this.formatMoney(invoice.dueAmount)],
    ];

    return createElement(
      Document,
      null,
      createElement(
        Page,
        { size: 'A4', style: styles.page },
        createElement(Text, { style: styles.title }, 'Invoice'),
        createElement(
          View,
          { style: styles.section },
          createElement(Text, null, `Invoice ${invoice.number}`),
          createElement(Text, { style: styles.muted }, `Date: ${this.formatDate(invoice.date)}`),
          createElement(Text, { style: styles.muted }, `Due: ${this.formatDate(invoice.dueDate)}`)
        ),
        createElement(
          View,
          { style: styles.section },
          createElement(Text, null, 'Bill to'),
          createElement(
            Text,
            null,
            `${member.firstName ?? ''} ${member.lastName ?? ''}`.trim() || 'Member'
          ),
          ...(member.email ? [createElement(Text, { style: styles.muted }, member.email)] : []),
          ...(plan?.name
            ? [createElement(Text, { style: styles.muted }, `Plan: ${plan.name}`)]
            : [])
        ),
        createElement(View, { style: styles.divider }),
        ...rows.map(([label, amount]) =>
          createElement(
            View,
            { style: styles.row },
            createElement(Text, null, label),
            createElement(Text, null, amount)
          )
        )
      )
    );
  }

  private async requireInvoice(id: number) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      select: { id: true },
    });
    if (!invoice) throw new NotFoundException(`Invoice with ID ${id} not found`);
  }

  private async generateInvoiceNumber(): Promise<string> {
    const settings = await this.settingsService.get();
    const invoiceSettings = this.asRecord(settings.invoice, 'settings.invoice');
    const configuredPrefix =
      typeof invoiceSettings.prefix === 'string'
        ? invoiceSettings.prefix.trim().replace(/^-+|-+$/g, '')
        : '';
    const prefix = configuredPrefix || 'GY';
    const sequencePrefix = `${prefix}-`;
    const existing = await this.prisma.invoice.findMany({
      where: { number: { startsWith: sequencePrefix } },
      select: { number: true },
    });
    const lastFromDatabase = existing.reduce((latest, invoice) => {
      const match = invoice.number.slice(sequencePrefix.length).match(/^\d+$/);
      return match ? Math.max(latest, Number(match[0])) : latest;
    }, 0);
    const savedNumber = invoiceSettings.last_number;
    const savedText =
      typeof savedNumber === 'number' || typeof savedNumber === 'string'
        ? String(savedNumber).trim()
        : '';
    const savedSequence = savedText.startsWith(sequencePrefix)
      ? Number(savedText.slice(sequencePrefix.length))
      : Number(savedText);
    const lastFromSettings =
      Number.isSafeInteger(savedSequence) && savedSequence >= 0 ? savedSequence : 0;
    const sequence = Math.max(lastFromDatabase, lastFromSettings) + 1;
    await this.settingsService.update({ invoice: { prefix, last_number: sequence } });
    return `${sequencePrefix}${sequence}`;
  }

  private async ledgerTotals(
    invoiceId: bigint,
    tx: Prisma.TransactionClient = this.prisma
  ): Promise<{ payments: number; refunds: number }> {
    const [payments, refunds] = await Promise.all([
      tx.invoiceTransaction.aggregate({
        where: { invoiceId, type: InvoiceTransactionType.PAYMENT, deletedAt: null },
        _sum: { amount: true },
      }),
      tx.invoiceTransaction.aggregate({
        where: { invoiceId, type: InvoiceTransactionType.REFUND, deletedAt: null },
        _sum: { amount: true },
      }),
    ]);
    return {
      payments: Number(payments._sum.amount ?? 0),
      refunds: Number(refunds._sum.amount ?? 0),
    };
  }

  private calculateLedger(
    total: number,
    payments: number,
    refunds: number,
    currentStatus: InvoiceStatus,
    dueDate: Date | null
  ) {
    const paid = this.roundMoney(Math.max(payments - refunds, 0));
    let due = this.roundMoney(Math.max(total - paid, 0));
    let status = currentStatus;
    if (status === InvoiceStatus.CANCELLED) {
      due = 0;
    } else if (refunds > 0) {
      status = InvoiceStatus.REFUND;
      due = 0;
    } else if (due <= 0 && paid > 0) {
      status = InvoiceStatus.PAID;
    } else if (paid > 0) {
      status = InvoiceStatus.PARTIAL;
    } else {
      status = InvoiceStatus.ISSUED;
    }
    if (due > 0 && dueDate && dueDate.getTime() < this.startOfToday().getTime()) {
      status = InvoiceStatus.OVERDUE;
    }
    return { paid, due, status };
  }

  private mapInvoice(invoice: InvoicePayload) {
    return {
      id: Number(invoice.id),
      number: invoice.number || null,
      subscription_id: Number(invoice.subscriptionId),
      date: this.dateOnly(invoice.date),
      due_date: this.dateOnly(invoice.dueDate),
      payment_method: invoice.paymentMethod,
      status: invoice.status.toLowerCase(),
      tax: Number(invoice.tax ?? 0),
      discount: invoice.discount === null ? null : Number(invoice.discount),
      discount_amount: Number(invoice.discountAmount ?? 0),
      discount_note: invoice.discountNote,
      subscription_fee: Number(invoice.subscriptionFee),
      total_amount: Number(invoice.totalAmount),
      paid_amount: Number(invoice.paidAmount),
      due_amount: Number(invoice.dueAmount),
      created_at: invoice.createdAt.toISOString(),
      updated_at: invoice.updatedAt.toISOString(),
      deleted_at: invoice.deletedAt?.toISOString() ?? null,
      subscription: {
        id: Number(invoice.subscription.id),
        member: invoice.subscription.member
          ? {
              id: Number(invoice.subscription.member.id),
              code: invoice.subscription.member.code,
              name: `${invoice.subscription.member.firstName ?? ''} ${invoice.subscription.member.lastName ?? ''}`.trim(),
            }
          : null,
        plan: invoice.subscription.plan
          ? {
              id: Number(invoice.subscription.plan.id),
              code: invoice.subscription.plan.code,
              name: invoice.subscription.plan.name,
              amount: Number(invoice.subscription.plan.amount),
              days: invoice.subscription.plan.days,
            }
          : null,
      },
    };
  }

  private mapTransaction(transaction: TransactionPayload) {
    return {
      id: Number(transaction.id),
      invoice_id: Number(transaction.invoiceId),
      type: transaction.type.toLowerCase(),
      amount: Number(transaction.amount),
      occurred_at: transaction.occurredAt.toISOString(),
      payment_method: transaction.paymentMethod,
      note: transaction.note,
      reference_id: transaction.referenceId,
      created_by: transaction.createdById === null ? null : Number(transaction.createdById),
      created_at: transaction.createdAt.toISOString(),
      updated_at: transaction.updatedAt.toISOString(),
    };
  }

  private parseStatus(value: unknown): InvoiceStatus {
    const status = this.requiredString(value, 'status', 30).toLowerCase();
    const result = statusNames[status];
    if (!result) throw this.validationError('status', 'is invalid');
    return result;
  }

  private parseTransactionType(value: unknown): InvoiceTransactionType {
    if (typeof value !== 'string') {
      throw this.validationError('type', 'must be payment or refund');
    }
    const type = value.toUpperCase();
    if (type !== InvoiceTransactionType.PAYMENT && type !== InvoiceTransactionType.REFUND) {
      throw this.validationError('type', 'must be payment or refund');
    }
    return type;
  }

  private parseTrashed(value: unknown): TrashedFilter {
    if (value === undefined || value === null || value === '') return 'without';
    if (value === 'with' || value === 'only' || value === 'without') return value;
    throw new BadRequestException('trashed must be with, only, or without');
  }

  private validateIncludes(value: unknown): void {
    if (value === undefined || value === null || value === '') return;
    const includes = Array.isArray(value) ? value : String(value).split(',');
    const allowed = new Set(['subscription', 'subscription.member', 'subscription.plan']);
    if (includes.some(item => typeof item !== 'string' || !allowed.has(item.trim()))) {
      throw new BadRequestException('include contains an unsupported relation');
    }
  }

  private parseSort(value: unknown): Prisma.InvoiceOrderByWithRelationInput[] {
    if (value === undefined || value === null || value === '') return [{ id: 'desc' }];
    const entries = Array.isArray(value) ? value : String(value).split(',');
    return entries.map(item => {
      if (typeof item !== 'string') throw new BadRequestException('sort is invalid');
      const [rawField, rawDirection] = item.split(':');
      const field = rawField.startsWith('-') ? rawField.slice(1) : rawField;
      const direction = rawDirection ?? (rawField.startsWith('-') ? 'desc' : 'asc');
      const column = sortableFields[field];
      if (!column || !['asc', 'desc'].includes(direction)) {
        throw new BadRequestException('sort contains an unsupported field or direction');
      }
      return { [column]: direction } as Prisma.InvoiceOrderByWithRelationInput;
    });
  }

  private dateRange(value: unknown, dateOnly: boolean): Prisma.DateTimeFilter {
    let from: string | undefined;
    let to: string | undefined;
    if (typeof value === 'string') {
      const input = value.trim();
      if (input.includes('..')) {
        const parts = input.split('..').map(part => part.trim());
        if (parts.length !== 2 || !parts[0] || !parts[1]) {
          throw new BadRequestException('date ranges must use from..to');
        }
        [from, to] = parts;
      } else {
        from = input;
        to = input;
      }
    } else {
      const range = this.asRecord(value, 'date filter');
      if (Object.keys(range).some(key => key !== 'from' && key !== 'to')) {
        throw new BadRequestException('date ranges may only contain from and to');
      }
      if (
        (range.from !== undefined && typeof range.from !== 'string') ||
        (range.to !== undefined && typeof range.to !== 'string')
      ) {
        throw new BadRequestException('date range bounds must be strings');
      }
      from = typeof range.from === 'string' ? range.from : undefined;
      to = typeof range.to === 'string' ? range.to : undefined;
    }
    const result: Prisma.DateTimeFilter = {};
    if (from) result.gte = this.parseDate(from, 'filter date', dateOnly);
    if (to) {
      const end = this.parseDate(to, 'filter date', dateOnly);
      result.lte = dateOnly ? new Date(end.getTime() + 86_399_999) : end;
    }
    if (from && to && result.gte && result.lte && result.gte > result.lte) {
      throw new BadRequestException('date range start must not be after end');
    }
    return result;
  }

  private positiveInteger(value: unknown, fallback: number, field: string): number {
    if (value === undefined || value === null || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      if (fallback === 0) throw this.validationError(field, 'must be a positive integer');
      throw new BadRequestException(`${field} must be a positive integer`);
    }
    return parsed;
  }

  private optionalString(value: unknown, field: string): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string`);
    return value;
  }

  private requiredString(value: unknown, field: string, maxLength: number): string {
    if (typeof value !== 'string' || value.trim() === '' || value.length > maxLength) {
      throw this.validationError(
        field,
        `must be a non-empty string of at most ${maxLength} characters`
      );
    }
    return value.trim();
  }

  private nullableString(value: unknown, field: string, maxLength: number): string | null {
    if (value === undefined || value === null || value === '') return null;
    return this.requiredString(value, field, maxLength);
  }

  private nullableText(value: unknown, field: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') throw this.validationError(field, 'must be a string');
    return value;
  }

  private money(value: unknown, field: string): number {
    const amount = typeof value === 'number' ? value : Number(value);
    if (
      value === undefined ||
      value === null ||
      value === '' ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      throw this.validationError(field, 'must be a non-negative number');
    }
    if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) {
      throw this.validationError(field, 'must have at most two decimal places');
    }
    return this.roundMoney(amount);
  }

  private configuredDiscount(value: unknown, settings: Record<string, unknown>): number {
    const discount = this.optionalPercentage(value);
    const charges = this.asRecord(settings.charges ?? {}, 'settings.charges');
    const configured = charges.discounts;
    if (configured === undefined || configured === null) return discount;
    if (!Array.isArray(configured)) {
      throw new InternalServerErrorException('configured charges.discounts must be an array');
    }

    const options = configured.map(item => {
      const percent = typeof item === 'number' ? item : Number(item);
      if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
        throw new InternalServerErrorException(
          'configured charges.discounts must contain percentages from 0 to 100'
        );
      }
      return this.roundMoney(percent);
    });
    // Legacy API accepts any valid percentage; configured values remain canonical choices.
    return options.find(option => option === discount) ?? discount;
  }

  private optionalPercentage(value: unknown): number {
    if (value === undefined || value === null || value === '') return 0;
    const percent = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw this.validationError('discount', 'must be between 0 and 100');
    }
    if (Math.abs(percent * 100 - Math.round(percent * 100)) > 1e-8) {
      throw this.validationError('discount', 'must have at most two decimal places');
    }
    return this.roundMoney(percent);
  }

  private inputValue(
    input: InvoiceInput,
    snakeName: keyof InvoiceInput,
    camelName: keyof InvoiceInput
  ): unknown {
    return Object.prototype.hasOwnProperty.call(input, snakeName)
      ? input[snakeName]
      : input[camelName];
  }

  private parseDate(value: unknown, field: string, dateOnly: boolean): Date {
    if (value === undefined || value === null || value === '') {
      throw this.validationError(field, 'is required');
    }
    if (typeof value !== 'string' && !(value instanceof Date)) {
      throw this.validationError(field, 'must be a valid date');
    }
    const parsed =
      dateOnly && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00.000Z`)
        : new Date(value);
    if (Number.isNaN(parsed.getTime())) throw this.validationError(field, 'must be a valid date');
    if (dateOnly && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      if (parsed.toISOString().slice(0, 10) !== value) {
        throw this.validationError(field, 'must be a valid date');
      }
    }
    return dateOnly
      ? new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()))
      : parsed;
  }

  private parseDateTime(value: unknown, field: string): Date {
    const date = this.parseDate(value, field, false);
    if (!(value instanceof Date) && typeof value === 'string' && !/[T ]/.test(value)) {
      throw this.validationError(field, 'must include a time');
    }
    date.setMilliseconds(0);
    return date;
  }

  private configuredTaxRate(settings: Record<string, unknown>): number {
    const charges = this.asRecord(settings.charges ?? {}, 'settings.charges');
    const value = charges.taxes;
    if (value === undefined || value === null || value === '') return 0;
    const rate = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(rate) || rate < 0) {
      throw new BadRequestException('configured charges.taxes must be a non-negative number');
    }
    return rate;
  }

  private asRecord(value: unknown, field: string): Record<string, unknown> {
    if (value === undefined || value === null) return {};
    if (typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException(`${field} must be an object`);
    }
    return value as Record<string, unknown>;
  }

  private assertNoDirectBalance(input: InvoiceInput): void {
    for (const field of ['total_amount', 'totalAmount', 'due_amount', 'dueAmount', 'tax']) {
      if (input[field] !== undefined) {
        throw this.validationError(field, 'is calculated by the invoice API');
      }
    }
  }

  private formatMoney(value: unknown): string {
    return Number(value ?? 0).toFixed(2);
  }

  private formatDate(value: Date | null): string {
    return value?.toISOString().slice(0, 10) ?? '';
  }

  private dateOnly(value: Date | null): string | null {
    return value?.toISOString().slice(0, 10) ?? null;
  }

  private startOfToday(): Date {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return today;
  }

  private roundMoney(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private validationError(field: string, message: string): UnprocessableEntityException {
    return new UnprocessableEntityException({
      message: 'Validation failed',
      errors: { [field]: [message] },
    });
  }

  private throwForUniqueConstraint(error: unknown, message: string): void {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException(message);
    }
  }
}
