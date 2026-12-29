import { STARTER_FAQS } from '../constants/starterFaqs.js';
import { ensureCoreSections, prisma } from './prisma.js';

/**
 * Seeds curated placement FAQs into a user's workspace without duplicating
 * questions they already have (matched by sectionId + lowercased title).
 */
export async function ensureStarterFaqsForUser(
  userId: string,
  options: { force?: boolean; sectionSlug?: string } = {},
): Promise<number> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, starterSeeded: true },
  });

  if (!user) return 0;
  if (!options.force && user.starterSeeded) return 0;

  await ensureCoreSections();

  const fixedSections = await prisma.section.findMany({
    where: { ownerKey: 'SYSTEM', isFixed: true },
    select: { id: true, slug: true },
  });
  const sectionIdBySlug = new Map(fixedSections.map((s) => [s.slug, s.id]));

  const existingQuestions = await prisma.question.findMany({
    where: { userId },
    select: { sectionId: true, title: true },
  });
  const existingKeys = new Set(
    existingQuestions.map((q) => `${q.sectionId}::${q.title.trim().toLowerCase()}`),
  );

  const itemsToCreate = STARTER_FAQS.filter((faq) => {
    if (options.sectionSlug && faq.sectionSlug !== options.sectionSlug) {
      return false;
    }
    const sectionId = sectionIdBySlug.get(faq.sectionSlug);
    if (!sectionId) return false;
    const key = `${sectionId}::${faq.title.trim().toLowerCase()}`;
    return !existingKeys.has(key);
  }).map((faq) => ({
    userId,
    sectionId: sectionIdBySlug.get(faq.sectionSlug)!,
    title: faq.title,
    answer: faq.answer,
    difficulty: faq.difficulty,
    tags: faq.tags,
    confidence: 0,
  }));

  await prisma.$transaction(async (tx) => {
    if (itemsToCreate.length > 0) {
      await tx.question.createMany({ data: itemsToCreate });
    }
    if (!user.starterSeeded) {
      await tx.user.update({
        where: { id: userId },
        data: { starterSeeded: true },
      });
    }
  });

  return itemsToCreate.length;
}
