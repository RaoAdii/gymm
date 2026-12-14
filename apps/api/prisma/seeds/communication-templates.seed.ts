// Communication Templates seed (equivalent to CommunicationTemplateSeeder)
import { PrismaClient } from '@prisma/client';

export async function seedCommunicationTemplates(prisma: PrismaClient) {
  console.log('  📧 Seeding communication templates...');

  const templates = [
    {
      key: 'invoice_issued',
      event: 'invoice_issued',
      name: 'Invoice issued',
      channel: 'EMAIL' as const,
      subject: 'Invoice {{ invoice_number }} - {{ status }}',
      body: `Hi {{ member_name }}, your invoice {{ invoice_number }} is {{ status }}. Total: {{ total }}. Amount due: {{ due }}.`,
    },
    {
      key: 'payment_reminder',
      event: 'payment_reminder',
      name: 'Payment reminder',
      channel: 'EMAIL' as const,
      subject: 'Payment reminder - Invoice {{ invoice_number }}',
      body: `Hi {{ member_name }}, this is a reminder that {{ due }} remains due for invoice {{ invoice_number }}.`,
    },
    {
      key: 'payment_receipt',
      event: 'payment_receipt',
      name: 'Payment receipt',
      channel: 'EMAIL' as const,
      subject: 'Payment received - {{ invoice_number }}',
      body: `Hi {{ member_name }}, we received your payment of {{ payment_amount }} for invoice {{ invoice_number }}. Remaining due: {{ due }}.`,
    },
    {
      key: 'member_welcome',
      event: 'member_welcome',
      name: 'Member welcome',
      channel: 'EMAIL' as const,
      subject: 'Welcome to {{ gym_name }}',
      body: `Hi {{ member_name }}, welcome to {{ gym_name }}. Your member ID is {{ member_code }}.`,
    },
    {
      key: 'membership_expiring',
      event: 'membership_expiring',
      name: 'Membership expiring',
      channel: 'EMAIL' as const,
      subject: 'Your membership ends on {{ end_date }}',
      body: `Hi {{ member_name }}, your {{ plan_name }} membership at {{ gym_name }} ends on {{ end_date }}.`,
    },
    {
      key: 'membership_renewed',
      event: 'membership_renewed',
      name: 'Membership renewed',
      channel: 'EMAIL' as const,
      subject: 'Your membership has been renewed',
      body: `Hi {{ member_name }}, your {{ plan_name }} membership at {{ gym_name }} has been renewed from {{ start_date }} until {{ end_date }}.`,
    },
    {
      key: 'membership_expired',
      event: 'membership_expired',
      name: 'Membership expired',
      channel: 'EMAIL' as const,
      subject: 'Your membership has expired',
      body: `Hi {{ member_name }}, your {{ plan_name }} membership at {{ gym_name }} expired on {{ end_date }}. Please contact us to renew.`,
    },
    {
      key: 'invoice_overdue',
      event: 'invoice_overdue',
      name: 'Invoice overdue',
      channel: 'EMAIL' as const,
      subject: 'Payment overdue - Invoice {{ invoice_number }}',
      body: `Hi {{ member_name }}, payment of {{ due }} for invoice {{ invoice_number }} was due on {{ due_date }}.`,
    },
    {
      key: 'member_inactive',
      event: 'member_inactive',
      name: 'Inactive member',
      channel: 'EMAIL' as const,
      subject: 'We miss seeing you at {{ gym_name }}',
      body: `Hi {{ member_name }}, we have not seen you at {{ gym_name }} for {{ inactive_days }} days. We would love to welcome you back.`,
    },
    {
      key: 'enquiry_follow_up',
      event: 'enquiry_follow_up',
      name: 'Enquiry follow-up',
      channel: 'EMAIL' as const,
      subject: 'Following up from {{ gym_name }}',
      body: `Hi {{ enquiry_name }}, we are following up about your interest in {{ interested_in }}. Please reply if you would like more information.`,
    },
  ];

  for (const template of templates) {
    await prisma.communicationTemplate.upsert({
      where: { key: template.key },
      update: {},
      create: template,
    });
  }

  // Create automations (disabled by default)
  const automations = [
    { event: 'invoice_issued', templateKey: 'invoice_issued', isEnabled: true },
    { event: 'payment_reminder', templateKey: 'payment_reminder', isEnabled: true },
    { event: 'payment_receipt', templateKey: 'payment_receipt', isEnabled: true },
    { event: 'member_welcome', templateKey: 'member_welcome', isEnabled: true },
    { event: 'membership_expiring', templateKey: 'membership_expiring', isEnabled: true },
    { event: 'membership_renewed', templateKey: 'membership_renewed', isEnabled: true },
    { event: 'membership_expired', templateKey: 'membership_expired', isEnabled: true },
    { event: 'invoice_overdue', templateKey: 'invoice_overdue', isEnabled: true },
    { event: 'member_inactive', templateKey: 'member_inactive', isEnabled: true },
    { event: 'enquiry_follow_up', templateKey: 'enquiry_follow_up', isEnabled: false },
  ];

  for (const auto of automations) {
    const template = await prisma.communicationTemplate.findUnique({
      where: { key: auto.templateKey },
    });

    if (template) {
      await prisma.communicationAutomation.upsert({
        where: { event: auto.event },
        update: {},
        create: {
          event: auto.event,
          communicationTemplateId: template.id,
          isEnabled: auto.isEnabled,
        },
      });
    }
  }

  console.log(`    ✅ Seeded ${templates.length} communication templates`);
  console.log(`    ✅ Seeded ${automations.length} communication automations`);
}