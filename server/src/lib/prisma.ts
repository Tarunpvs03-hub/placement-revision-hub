import { PrismaClient } from '@prisma/client';
import { CORE_SECTIONS } from '../constants/coreSections.js';

export const prisma = new PrismaClient();

let coreSectionsEnsured = false;

/**
 * Ensures fixed placement sections exist so every user sees core topics
 * immediately even on a freshly provisioned database.
 */
export async function ensureCoreSections(): Promise<void> {
  if (coreSectionsEnsured) return;

  for (const section of CORE_SECTIONS) {
    await prisma.section.upsert({
      where: {
        ownerKey_slug: {
          ownerKey: 'SYSTEM',
          slug: section.slug,
        },
      },
      update: {},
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

  coreSectionsEnsured = true;
}
