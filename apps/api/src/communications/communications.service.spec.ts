import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CommunicationChannel, CommunicationDeliveryStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { CommunicationsService } from './communications.service';

describe('CommunicationsService', () => {
  let service: CommunicationsService;
  const prisma = {
    communicationTemplate: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    communicationAutomation: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
    },
    communicationDelivery: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation((callback: (transaction: unknown) => unknown) =>
      callback(prisma as unknown as PrismaService)
    );
    service = new CommunicationsService(prisma as unknown as PrismaService);
  });

  it('creates custom templates with generated keys and validates event placeholders', async () => {
    prisma.communicationTemplate.create.mockResolvedValue({
      id: 3n,
      key: 'custom_new',
      event: 'member_welcome',
      name: 'Birthday',
      channel: CommunicationChannel.EMAIL,
      subject: 'Hello {{ member_name }}',
      body: 'Welcome to {{ gym_name }}',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      _count: { deliveries: 0 },
      automations: [],
    });
    const template = await service.createTemplate({
      name: 'Birthday',
      event: 'member_welcome',
      subject: 'Hello {{ member_name }}',
      body: 'Welcome to {{ gym_name }}',
    });

    expect(prisma.communicationTemplate.create.mock.calls[0][0].data).toMatchObject({
      event: 'member_welcome',
      channel: CommunicationChannel.EMAIL,
    });
    expect(prisma.communicationTemplate.create.mock.calls[0][0].data.key).toMatch(
      /^custom_[a-f0-9]{26}$/
    );
    expect(template.availableVariables).toEqual(['member_name', 'member_code', 'gym_name']);
    expect(template.isSystem).toBe(false);
  });

  it('rejects unsupported variables and prevents renaming system templates', async () => {
    prisma.communicationTemplate.findFirst.mockResolvedValue({
      id: 1n,
      key: 'member_welcome',
      event: 'member_welcome',
      name: 'Member welcome',
      channel: CommunicationChannel.EMAIL,
      subject: 'Welcome',
      body: 'Hello',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      _count: { deliveries: 0 },
      automations: [],
    });

    await expect(
      service.updateTemplate(1, { subject: 'Hello {{ password }}' })
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.updateTemplate(1, { name: 'Changed' })).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(prisma.communicationTemplate.update).not.toHaveBeenCalled();
  });

  it('renders only a safe local preview and never dispatches a delivery', async () => {
    prisma.communicationTemplate.findFirst.mockResolvedValue({
      id: 1n,
      key: 'member_welcome',
      event: 'member_welcome',
      name: 'Member welcome',
      channel: CommunicationChannel.EMAIL,
      subject: 'Welcome to {{ gym_name }}',
      body: 'Hi {{ member_name }} ({{ member_code }})',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      _count: { deliveries: 0 },
      automations: [],
    });

    const preview = await service.previewTemplate(1);
    expect(preview.subject).toBe('Welcome to Demo Gym');
    expect(preview.testSubject).toBe('[Test] Welcome to Demo Gym');
    expect(preview.body).toBe('Hi Taylor Member (MEM-001)');
    expect(prisma.communicationDelivery.findMany).not.toHaveBeenCalled();
  });

  it('protects system-template deletion and hides encrypted retry context from delivery responses', async () => {
    prisma.communicationTemplate.findFirst.mockResolvedValue({
      id: 1n,
      key: 'invoice_issued',
      event: 'invoice_issued',
      name: 'Invoice issued',
      channel: CommunicationChannel.EMAIL,
      subject: 'Invoice',
      body: 'Hello',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      _count: { deliveries: 0 },
      automations: [],
    });
    await expect(service.softDeleteTemplate(1)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.communicationTemplate.updateMany).not.toHaveBeenCalled();

    prisma.communicationDelivery.findMany.mockResolvedValue([
      {
        id: 5n,
        communicationTemplateId: 1n,
        actorId: null,
        relatedType: null,
        relatedId: null,
        channel: CommunicationChannel.EMAIL,
        recipient: 'owner@example.test',
        subject: 'Test',
        status: CommunicationDeliveryStatus.FAILED,
        isTest: true,
        queuedAt: null,
        sentAt: null,
        failedAt: new Date(),
        failureReason: 'Temporary failure',
        retryPayload: 'encrypted-private-context',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        template: {
          id: 1n,
          key: 'invoice_issued',
          name: 'Invoice issued',
          event: 'invoice_issued',
          deletedAt: null,
        },
        actor: null,
      },
    ]);
    prisma.communicationDelivery.count.mockResolvedValue(1);
    const response = await service.findDeliveries({});
    expect(prisma.communicationDelivery.findMany.mock.calls[0][0].where).toEqual({
      deletedAt: null,
    });
    expect(response.data[0]).not.toHaveProperty('retryPayload');
    expect(response.data[0]).not.toHaveProperty('retry_payload');
  });
});
