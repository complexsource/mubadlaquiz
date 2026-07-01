import { prisma } from "@/lib/prisma";
import { Prisma, QuizSessionStep } from "@prisma/client";

export async function trackEvent(input: {
  type: string;
  step?: QuizSessionStep;
  userId?: string;
  sessionId?: string;
  metadata?: Prisma.InputJsonObject;
}) {
  await prisma.analyticsEvent.create({
    data: {
      type: input.type,
      step: input.step,
      userId: input.userId,
      sessionId: input.sessionId,
      metadata: input.metadata
    }
  });
}

export async function getScoreTier(scorePercent: number) {
  const tier = await prisma.scoreParameter.findFirst({
    where: {
      minScore: { lte: scorePercent },
      maxScore: { gte: scorePercent }
    },
    orderBy: { minScore: "asc" }
  });

  return (
    tier ?? {
      title: "Match Point Mindset",
      description: "You played through the full quiz and earned your reward."
    }
  );
}

export function toPercent(correct: number, total: number) {
  if (!total) return 0;
  return Math.round((correct / total) * 100);
}
