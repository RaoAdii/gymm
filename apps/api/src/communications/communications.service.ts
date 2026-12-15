import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CommunicationChannel, CommunicationDeliveryStatus, Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  COMMUNICATION_EVENTS,
  CommunicationEventInput,
  CreateCommunicationTemplateDto,
  UpdateCommunicationTemplateDto,
} from './dto/communication-template.dto';

type Trashed = 'with' | 'only' | 'without';

export interface CommunicationsUser {
  id: number | bigint | string;
  roles?: string[];
  permissions?: string[];
}

export interface CommunicationsIndexParams {
  q?: unknown;
  page?: unknown;
  per_page?: unknown;
  perPage?: unknown;
  sort?: unknown;
  trashed?: unknown;
  filter?: unknown;
  [key: string]: unknown;
}

const systemKeys = new Set<string>(COMMUNICATION_EVENTS);
const variableAllowlist: Record<CommunicationEventInput, readonly string[]> = {
  invoice_issued: ['member_name', 'invoice_number', 'status', 'total', 'paid', 'due', 'gym_name'],
  payment_reminder: [
    'member_name',
    'invoice_number',
    'status',
    'total',
    'paid',
    'due',
    'due_date',
    'gym_name',
  ],
  payment_receipt: [
    'member_name',
    'invoice_number',
    'status',
    'total',
    'paid',
    'due',
    'payment_amount',
    'gym_name',
  ],
  member_welcome: ['member_name', 'member_code', 'gym_name'],
  membership_expiring: ['member_name', 'member_code', 'plan_name', 'end_date', 'gym_name'],
  membership_renewed: [
    'member_name',
    'member_code',
    'plan_name',
    'start_date',
    'end_date',
    'gym_name',
  ],
  membership_expired: ['member_name', 'member_code', 'plan_name', 'end_date', 'gym_name'],
  invoice_overdue: [
    'member_name',
    'invoice_number',
    'status',
    'total',
    'paid',
    'due',
    'due_date',
    'gym_name',
  ],
  member_inactive: ['member_name', 'member_code', 'inactive_days', 'last_visit_date', 'gym_name'],
  enquiry_follow_up: ['enquiry_name', 'interested_in', 'follow_up_date', 'lead_owner', 'gym_name'],
};
const samples: Record<string, string> = {
  member_name: 'Taylor Member',
  member_code: 'MEM-001',
  invoice_number: 'INV-1001',
  status: 'Issued',
  total: '1,500.00',
  paid: '500.00',
  due: '1,000.00',
  due_date: '15 Dec 2026',
  payment_amount: '500.00',
  gym_name: 'Demo Gym',
  plan_name: 'Premium',
  start_date: '15 Dec 2026',
  end_date: '14 Jan 2027',
  inactive_days: '14',
  last_visit_date: '01 Dec 2026',
  enquiry_name: 'Alex Morgan',
  interested_in: 'Strength training',
  follow_up_date: '17 Dec 2026',
  lead_owner: 'Sam Staff',
};

const templateSortFields: Record<
  string,
  keyof Prisma.CommunicationTemplateOrderByWithRelationInput
> = {
  id: 'id',
  name: 'name',
  event: 'event',
  created_at: 'createdAt',
  createdAt: 'createdAt',
  updated_at: 'updatedAt',
  updatedAt: 'updatedAt',
};
const deliverySortFields: Record<
  string,
  keyof Prisma.CommunicationDeliveryOrderByWithRelationInput
> = {
  id: 'id',
  created_at: 'createdAt',
  createdAt: 'createdAt',
  queued_at: 'queuedAt',
  queuedAt: 'queuedAt',
  sent_at: 'sentAt',
  sentAt: 'sentAt',
};

@Injectable()
export class CommunicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findTemplates(params: CommunicationsIndexParams) {
    const pagination = parsePagination(params);
    const trashed = parseTrashed(params.trashed);
    const filter = parseObject(params.filter, 'filter', ['event', 'channel']);
    const where: Prisma.CommunicationTemplateWhereInput = {};
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    if (filter.event !== undefined && filter.event !== '') {
      const event = optionalString(filter.event, 'filter[event]');
      if (!event || !COMMUNICATION_EVENTS.includes(event as CommunicationEventInput)) {
        throw new BadRequestException('filter[event] is invalid');
      }
      where.event = event;
    }
    if (filter.channel !== undefined && filter.channel !== '') {
      where.channel = parseChannel(filter.channel);
    }
    const q = optionalString(params.q, 'q')?.trim();
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { event: { contains: q } },
        { subject: { contains: q } },
      ];
    }
    const orderBy = parseSort(params.sort, templateSortFields, 'name', 'asc');
    const [records, total] = await Promise.all([
      this.prisma.communicationTemplate.findMany({
        where,
        include: {
          _count: { select: { deliveries: true } },
          automations: { select: { event: true, communicationTemplateId: true, isEnabled: true } },
        },
        orderBy,
        skip: (pagination.page - 1) * pagination.perPage,
        take: pagination.perPage,
      }),
      this.prisma.communicationTemplate.count({ where }),
    ]);
    return {
      data: records.map(record => this.mapTemplate(record)),
      meta: paginationMeta(total, pagination.page, pagination.perPage),
    };
  }

  async findTemplate(id: number) {
    const record = await this.prisma.communicationTemplate.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: {
        _count: { select: { deliveries: true } },
        automations: { select: { event: true, communicationTemplateId: true, isEnabled: true } },
      },
    });
    if (!record) throw new NotFoundException(`Communication template with ID ${id} not found`);
    return this.mapTemplate(record);
  }

  async createTemplate(dto: CreateCommunicationTemplateDto) {
    const event = validateEvent(dto.event);
    const name = requiredText(dto.name, 'name', 255);
    const subject = requiredText(dto.subject, 'subject', 150);
    const body = requiredText(dto.body, 'body');
    validateVariables(event, subject, body);
    const key = `custom_${randomBytes(13).toString('hex')}`;
    const record = await this.prisma.communicationTemplate.create({
      data: {
        key,
        event,
        name,
        channel: CommunicationChannel.EMAIL,
        subject,
        body,
      },
      include: {
        _count: { select: { deliveries: true } },
        automations: { select: { event: true, communicationTemplateId: true, isEnabled: true } },
      },
    });
    return this.mapTemplate(record);
  }

  async updateTemplate(id: number, dto: UpdateCommunicationTemplateDto) {
    const existing = await this.findTemplateRecord(id);
    const isSystem = systemKeys.has(existing.key);
    const data: Prisma.CommunicationTemplateUpdateInput = {};
    const event = dto.event === undefined ? existing.event : validateEvent(dto.event);
    const subject =
      dto.subject === undefined ? existing.subject : requiredText(dto.subject, 'subject', 150);
    const body = dto.body === undefined ? existing.body : requiredText(dto.body, 'body');
    validateVariables(event, subject, body);

    if (isSystem) {
      if (dto.event !== undefined && dto.event !== existing.event) {
        throw new BadRequestException('The event of a system template cannot be changed');
      }
      if (dto.name !== undefined && dto.name !== existing.name) {
        throw new BadRequestException('The name of a system template cannot be changed');
      }
      if (dto.channel !== undefined && parseChannel(dto.channel) !== existing.channel) {
        throw new BadRequestException('The channel of a system template cannot be changed');
      }
    } else {
      if (dto.name !== undefined) data.name = requiredText(dto.name, 'name', 255);
      if (dto.event !== undefined && dto.event !== existing.event) {
        const used = await this.prisma.communicationAutomation.findUnique({
          where: { event: existing.event },
          select: { id: true },
        });
        if (used)
          throw new ConflictException('A template event cannot be changed while it is in use');
        data.event = event;
      }
      if (dto.channel !== undefined) data.channel = parseChannel(dto.channel);
    }
    if (dto.subject !== undefined) data.subject = subject;
    if (dto.body !== undefined) data.body = body;

    const record = await this.prisma.communicationTemplate.update({
      where: { id: existing.id },
      data,
      include: {
        _count: { select: { deliveries: true } },
        automations: { select: { event: true, communicationTemplateId: true, isEnabled: true } },
      },
    });
    return this.mapTemplate(record);
  }

  async softDeleteTemplate(id: number): Promise<void> {
    const template = await this.findTemplateRecord(id);
    if (systemKeys.has(template.key)) {
      throw new ForbiddenException('System communication templates cannot be deleted');
    }
    await this.prisma.$transaction(async transaction => {
      const automations = await transaction.communicationAutomation.findMany({
        where: { communicationTemplateId: template.id, deletedAt: null },
        select: { id: true, event: true },
      });
      for (const automation of automations) {
        const defaultTemplate = await transaction.communicationTemplate.findFirst({
          where: { key: automation.event, deletedAt: null },
          select: { id: true },
        });
        if (defaultTemplate) {
          await transaction.communicationAutomation.update({
            where: { id: automation.id },
            data: { communicationTemplateId: defaultTemplate.id },
          });
        }
      }
      const result = await transaction.communicationTemplate.updateMany({
        where: { id: template.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (result.count !== 1)
        throw new NotFoundException(`Communication template with ID ${id} not found`);
    });
  }

  async previewTemplate(id: number) {
    const record = await this.findTemplateRecord(id);
    const variables = Object.fromEntries(
      ((variableAllowlist[record.event as CommunicationEventInput] ?? []) as string[]).map(name => [
        name,
        samples[name] ?? `{{ ${name} }}`,
      ])
    );
    const subject = render(record.subject, variables);
    const body = render(record.body, variables);
    return {
      id: Number(record.id),
      event: record.event,
      variables,
      subject,
      testSubject: `[Test] ${subject}`,
      body,
    };
  }

  async useTemplate(id: number) {
    const template = await this.findTemplateRecord(id);
    const event = validateEvent(template.event);
    const existing = await this.prisma.communicationAutomation.findUnique({
      where: { event },
      select: { isEnabled: true },
    });
    const automation = await this.prisma.communicationAutomation.upsert({
      where: { event },
      update: { communicationTemplateId: template.id, deletedAt: null },
      create: {
        event,
        communicationTemplateId: template.id,
        isEnabled: false,
      },
    });
    return {
      event: automation.event,
      templateId: Number(automation.communicationTemplateId),
      enabled: existing?.isEnabled ?? false,
    };
  }

  async setAutomation(id: number, enabled: boolean, _actor: CommunicationsUser) {
    if (typeof enabled !== 'boolean') throw new BadRequestException('enabled must be a boolean');
    const template = await this.findTemplateRecord(id);
    const event = validateEvent(template.event);
    const desiredEnabled = enabled && isAutomaticEvent(event);
    const automation = await this.prisma.communicationAutomation.upsert({
      where: { event },
      update: {
        communicationTemplateId: template.id,
        isEnabled: desiredEnabled,
        deletedAt: null,
      },
      create: {
        event,
        communicationTemplateId: template.id,
        isEnabled: desiredEnabled,
      },
    });
    return {
      event: automation.event,
      templateId: Number(automation.communicationTemplateId),
      enabled: automation.isEnabled,
      automaticDeliverySupported: isAutomaticEvent(event),
    };
  }

  async findDeliveries(params: CommunicationsIndexParams) {
    const pagination = parsePagination(params);
    const trashed = parseTrashed(params.trashed);
    const filter = parseObject(params.filter, 'filter', [
      'status',
      'templateId',
      'communicationTemplateId',
      'recipient',
      'isTest',
    ]);
    const where: Prisma.CommunicationDeliveryWhereInput = {};
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    if (filter.status !== undefined && filter.status !== '') {
      where.status = parseDeliveryStatus(filter.status);
    }
    const templateId = filter.templateId ?? filter.communicationTemplateId;
    if (templateId !== undefined && templateId !== '') {
      where.communicationTemplateId = BigInt(parsePositiveInt(templateId, 'filter[templateId]'));
    }
    if (filter.recipient !== undefined && filter.recipient !== '') {
      where.recipient = { contains: requiredString(filter.recipient, 'filter[recipient]') };
    }
    if (filter.isTest !== undefined && filter.isTest !== '') {
      where.isTest = parseBoolean(filter.isTest, 'filter[isTest]');
    }
    const q = optionalString(params.q, 'q')?.trim();
    if (q) {
      where.OR = [{ recipient: { contains: q } }, { subject: { contains: q } }];
    }
    const orderBy = parseSort(params.sort, deliverySortFields, 'createdAt', 'desc');
    const [records, total] = await Promise.all([
      this.prisma.communicationDelivery.findMany({
        where,
        include: {
          template: { select: { id: true, key: true, name: true, event: true, deletedAt: true } },
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy,
        skip: (pagination.page - 1) * pagination.perPage,
        take: pagination.perPage,
      }),
      this.prisma.communicationDelivery.count({ where }),
    ]);
    return {
      data: records.map(record => this.mapDelivery(record)),
      meta: paginationMeta(total, pagination.page, pagination.perPage),
    };
  }

  async findDelivery(id: number) {
    const record = await this.prisma.communicationDelivery.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: {
        template: { select: { id: true, key: true, name: true, event: true, deletedAt: true } },
        actor: { select: { id: true, name: true, email: true } },
      },
    });
    if (!record) throw new NotFoundException(`Communication delivery with ID ${id} not found`);
    return this.mapDelivery(record);
  }

  async softDeleteDelivery(id: number): Promise<void> {
    const result = await this.prisma.communicationDelivery.updateMany({
      where: { id: BigInt(id), deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count !== 1)
      throw new NotFoundException(`Communication delivery with ID ${id} not found`);
  }

  private async findTemplateRecord(id: number) {
    const record = await this.prisma.communicationTemplate.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: {
        _count: { select: { deliveries: true } },
        automations: { select: { event: true, communicationTemplateId: true, isEnabled: true } },
      },
    });
    if (!record) throw new NotFoundException(`Communication template with ID ${id} not found`);
    return record;
  }

  private mapTemplate(record: {
    id: bigint;
    key: string;
    event: string;
    name: string;
    channel: CommunicationChannel;
    subject: string;
    body: string;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    _count?: { deliveries: number };
    automations?: { event: string; communicationTemplateId: bigint; isEnabled: boolean }[];
  }) {
    const variables = variableAllowlist[record.event as CommunicationEventInput] ?? [];
    const automation = record.automations?.find(item => item.event === record.event);
    const isUsedForEvent = automation
      ? automation.communicationTemplateId === record.id
      : record.key === record.event;
    return {
      id: Number(record.id),
      key: record.key,
      event: record.event,
      name: record.name,
      channel: record.channel,
      subject: record.subject,
      body: record.body,
      availableVariables: [...variables],
      isSystem: systemKeys.has(record.key),
      canBeDeleted: !systemKeys.has(record.key),
      isUsedForEvent,
      isAutomaticDeliveryEnabled:
        isUsedForEvent &&
        (automation?.isEnabled ?? false) &&
        isAutomaticEvent(record.event as CommunicationEventInput),
      deliveriesCount: record._count?.deliveries ?? 0,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      deletedAt: record.deletedAt,
    };
  }

  private mapDelivery(record: {
    id: bigint;
    communicationTemplateId: bigint;
    actorId: bigint | null;
    relatedType: string | null;
    relatedId: bigint | null;
    channel: CommunicationChannel;
    recipient: string;
    subject: string | null;
    status: CommunicationDeliveryStatus;
    isTest: boolean;
    queuedAt: Date | null;
    sentAt: Date | null;
    failedAt: Date | null;
    failureReason: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    template?: { id: bigint; key: string; name: string; event: string; deletedAt: Date | null };
    actor?: { id: bigint; name: string | null; email: string } | null;
  }) {
    return {
      id: Number(record.id),
      communicationTemplateId: Number(record.communicationTemplateId),
      actorId: record.actorId === null ? null : Number(record.actorId),
      relatedType: record.relatedType,
      relatedId: record.relatedId === null ? null : Number(record.relatedId),
      channel: record.channel,
      recipient: record.recipient,
      subject: record.subject,
      status: record.status,
      isTest: record.isTest,
      queuedAt: record.queuedAt,
      sentAt: record.sentAt,
      failedAt: record.failedAt,
      failureReason: record.failureReason,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      deletedAt: record.deletedAt,
      ...(record.template
        ? { template: { ...record.template, id: Number(record.template.id) } }
        : {}),
      ...(record.actor ? { actor: { ...record.actor, id: Number(record.actor.id) } } : {}),
    };
  }
}

function parsePagination(params: CommunicationsIndexParams) {
  const page = params.page === undefined ? 1 : parsePositiveInt(params.page, 'page');
  const perPage = Math.min(
    params.per_page === undefined && params.perPage === undefined
      ? 15
      : parsePositiveInt(params.per_page ?? params.perPage, 'per_page'),
    100
  );
  return { page, perPage };
}

function paginationMeta(total: number, page: number, perPage: number) {
  return { total, page, perPage, lastPage: Math.ceil(total / perPage) };
}

function parsePositiveInt(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException(`${field} must be a positive integer`);
  }
  return parsed;
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string`);
  return value;
}

function requiredString(value: unknown, field: string): string {
  const result = optionalString(value, field)?.trim();
  if (!result) throw new BadRequestException(`${field} must not be empty`);
  return result;
}

function requiredText(value: unknown, field: string, maxLength?: number): string {
  const text = requiredString(value, field);
  if (maxLength !== undefined && text.length > maxLength) {
    throw new BadRequestException(`${field} must be at most ${maxLength} characters`);
  }
  return text;
}

function parseTrashed(value: unknown): Trashed {
  if (value === undefined || value === null || value === '') return 'without';
  if (value === 'with' || value === 'only' || value === 'without') return value;
  throw new BadRequestException('trashed must be with, only, or without');
}

function parseObject(value: unknown, field: string, allowed: string[]): Record<string, unknown> {
  if (value === undefined || value === null || value === '') return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException(`${field} must be an object`);
  }
  const result = value as Record<string, unknown>;
  const invalid = Object.keys(result).find(key => !allowed.includes(key));
  if (invalid) throw new BadRequestException(`${field}[${invalid}] is not supported`);
  return result;
}

function parseSort<T extends Record<string, string>>(
  input: unknown,
  fields: T,
  defaultField: T[keyof T],
  defaultDirection: 'asc' | 'desc'
): Record<string, 'asc' | 'desc'>[] {
  if (input === undefined || input === null || input === '') {
    return [{ [defaultField]: defaultDirection }];
  }
  if (typeof input !== 'string') throw new BadRequestException('sort must be a string');
  return input.split(',').map(part => {
    const [rawField, rawDirection] = part.trim().split(':');
    const descending = rawField.startsWith('-');
    const field = descending ? rawField.slice(1) : rawField;
    const direction = rawDirection ?? (descending ? 'desc' : 'asc');
    const column = fields[field];
    if (!column || !['asc', 'desc'].includes(direction)) {
      throw new BadRequestException(`sort[${part}] is not supported`);
    }
    return { [column]: direction as 'asc' | 'desc' };
  });
}

function parseChannel(value: unknown): CommunicationChannel {
  const normalized = optionalString(value, 'channel')?.toUpperCase();
  if (normalized !== CommunicationChannel.EMAIL) {
    throw new BadRequestException('Only email communication templates are supported');
  }
  return CommunicationChannel.EMAIL;
}

function validateEvent(value: unknown): CommunicationEventInput {
  const event = optionalString(value, 'event');
  if (!event || !COMMUNICATION_EVENTS.includes(event as CommunicationEventInput)) {
    throw new BadRequestException('event is not supported');
  }
  return event as CommunicationEventInput;
}

function validateVariables(event: string, subject: string, body: string): void {
  const allowed = new Set(variableAllowlist[event as CommunicationEventInput] ?? []);
  for (const [field, content] of [
    ['subject', subject],
    ['body', body],
  ] as const) {
    const variables = [...content.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map(match => match[1]);
    const unsupported = [...new Set(variables.filter(variable => !allowed.has(variable)))];
    if (unsupported.length > 0) {
      throw new BadRequestException({
        message: `Unsupported variables: ${unsupported.join(', ')}`,
        errors: { [field]: [`Unsupported variables: ${unsupported.join(', ')}`] },
      });
    }
  }
}

function render(content: string, variables: Record<string, string>): string {
  return content.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_match, variable: string) => {
    return variables[variable] ?? `{{ ${variable} }}`;
  });
}

function isAutomaticEvent(event: CommunicationEventInput): boolean {
  return event !== 'payment_reminder';
}

function parseDeliveryStatus(value: unknown): CommunicationDeliveryStatus {
  const normalized = optionalString(value, 'filter[status]')?.toUpperCase();
  if (
    !normalized ||
    !Object.values(CommunicationDeliveryStatus).includes(normalized as CommunicationDeliveryStatus)
  ) {
    throw new BadRequestException('filter[status] is invalid');
  }
  return normalized as CommunicationDeliveryStatus;
}

function parseBoolean(value: unknown, field: string): boolean {
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  throw new BadRequestException(`${field} must be a boolean`);
}
