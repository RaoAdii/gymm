// World data seed (countries, states, cities) - using country-state-city package
import { PrismaClient } from '@prisma/client';

export async function seedWorld(prisma: PrismaClient) {
  console.log('  🌍 World data available via country-state-city package at runtime');
}