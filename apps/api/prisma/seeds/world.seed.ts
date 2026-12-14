// World data seed (countries, states, cities) - using country-state-city package
import { PrismaClient } from '@prisma/client';
import { getCountries, getStates, getCities } from 'country-state-city';

export async function seedWorld(prisma: PrismaClient) {
  console.log('  🌍 Seeding world data (countries, states, cities)...');

  // Note: We don't store world data in the database in this implementation.
  // The `country-state-city` package provides this data at runtime.
  // This seed function is a placeholder for any custom world data needs.
  // If you need to store specific countries/states/cities in DB, uncomment below.

  /*
  const countries = getCountries();
  for (const country of countries) {
    await prisma.country.upsert({
      where: { isoCode: country.isoCode },
      update: {},
      create: {
        isoCode: country.isoCode,
        name: country.name,
        phoneCode: country.phonecode,
      },
    });
  }
  console.log(`    ✅ Seeded ${countries.length} countries`);
  */

  console.log('  🌍 World data available via country-state-city package at runtime');
}