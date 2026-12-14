// Services seed (equivalent to ServiceSeeder)
import { PrismaClient } from '@prisma/client';

const services = [
  { name: 'Gym Access', description: 'Access to gym facilities and equipment', sortOrder: 1 },
  { name: 'Personal Training', description: 'One-on-one personal training sessions', sortOrder: 2 },
  { name: 'Group Classes', description: 'Group fitness classes (Yoga, Zumba, HIIT, etc.)', sortOrder: 3 },
  { name: 'Swimming Pool', description: 'Access to swimming pool facilities', sortOrder: 4 },
  { name: 'Sauna & Steam', description: 'Access to sauna and steam room', sortOrder: 5 },
  { name: 'Nutrition Counseling', description: 'Personalized nutrition and diet planning', sortOrder: 6 },
  { name: 'Physiotherapy', description: 'Physiotherapy and rehabilitation services', sortOrder: 7 },
];

export async function seedServices(prisma: PrismaClient) {
  console.log('  🏋️ Seeding services...');

  for (const service of services) {
    await prisma.service.upsert({
      where: { name: service.name },
      update: {},
      create: {
        ...service,
        isActive: true,
      },
    });
  }

  console.log(`    ✅ Seeded ${services.length} services`);
}