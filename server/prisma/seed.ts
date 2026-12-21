import { PrismaClient } from '@prisma/client';
import { CORE_SECTIONS } from '../src/constants/coreSections.js';

const prisma = new PrismaClient();

export async function seedCoreSections() {
  for (const section of CORE_SECTIONS) {
    await prisma.section.upsert({
      where: {
        ownerKey_slug: {
          ownerKey: 'SYSTEM',
          slug: section.slug,
        },
      },
      update: {
        name: section.name,
        description: section.description,
        icon: section.icon,
        sortOrder: section.sortOrder,
        isFixed: true,
        userId: null,
      },
      create: {
        name: section.name,
        slug: section.slug,
        description: section.description,
        icon: section.icon,
        sortOrder: section.sortOrder,
        isFixed: true,
        ownerKey: 'SYSTEM',
        userId: null,
      },
    });
  }
}

async function main() {
  await seedCoreSections();
  console.log(`Seeded ${CORE_SECTIONS.length} fixed placement sections.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
