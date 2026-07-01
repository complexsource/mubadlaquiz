import { NextResponse } from "next/server";
import { Prisma, QuizSessionStep } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getScoreTier, toPercent, trackEvent } from "@/lib/quiz";
import { finishSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const parsed = finishSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Quiz session was not found." }, { status: 400 });
  }

  const { sessionId, userId } = parsed.data;
  const session = await prisma.quizSession.findFirst({
    where: { id: sessionId, userId },
    include: { result: true, couponIssue: { include: { coupon: true } } }
  });
  if (!session) return NextResponse.json({ error: "Quiz session was not found." }, { status: 404 });

  if (session.result) {
    return NextResponse.json({
      correctAnswers: session.result.correctAnswers,
      totalQuestions: session.result.totalQuestions,
      scorePercent: session.result.scorePercent,
      tierLabel: session.result.tierLabel,
      tierDescription: session.result.tierDescription,
      couponCode: session.couponIssue?.coupon.code ?? null
    });
  }

  const [totalQuestions, correctAnswers, answeredCount] = await Promise.all([
    prisma.quizQuestion.count({ where: { isActive: true } }),
    prisma.userQuizAnswer.count({ where: { sessionId, userId, isCorrect: true } }),
    prisma.userQuizAnswer.count({ where: { sessionId, userId } })
  ]);

  if (answeredCount < totalQuestions) {
    return NextResponse.json({ error: "Please answer every question before viewing your score." }, { status: 400 });
  }

  const scorePercent = toPercent(correctAnswers, totalQuestions);
  const tier = await getScoreTier(scorePercent);

  const finished = await prisma.$transaction(async (tx) => {
    const result = await tx.quizResult.create({
      data: {
        sessionId,
        userId,
        totalQuestions,
        correctAnswers,
        scorePercent,
        tierLabel: tier.title,
        tierDescription: tier.description
      }
    });

    await tx.quizSession.update({
      where: { id: sessionId },
      data: {
        completedAt: new Date(),
        currentStep: QuizSessionStep.SCORE
      }
    });

    const assigned = await tx.$queryRaw<Array<{ id: string; code: string }>>(Prisma.sql`
      UPDATE "CouponCode"
      SET status = 'ISSUED',
          "issuedToUserId" = ${userId},
          "issuedAt" = NOW(),
          "updatedAt" = NOW()
      WHERE id = (
        SELECT id
        FROM "CouponCode"
        WHERE status = 'AVAILABLE'
        ORDER BY random()
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, code
    `);

    const coupon = assigned[0] ?? null;
    if (coupon) {
      await tx.couponIssue.create({
        data: {
          couponId: coupon.id,
          sessionId,
          userId
        }
      });
    }

    return { result, coupon };
  });

  await trackEvent({
    type: "quiz_completed",
    step: QuizSessionStep.SCORE,
    userId,
    sessionId,
    metadata: {
      correctAnswers,
      totalQuestions,
      scorePercent,
      couponIssued: Boolean(finished.coupon)
    }
  });

  return NextResponse.json({
    correctAnswers: finished.result.correctAnswers,
    totalQuestions: finished.result.totalQuestions,
    scorePercent: finished.result.scorePercent,
    tierLabel: finished.result.tierLabel,
    tierDescription: finished.result.tierDescription,
    couponCode: finished.coupon?.code ?? null
  });
}
