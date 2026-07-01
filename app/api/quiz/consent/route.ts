import { NextResponse } from "next/server";
import { QuizSessionStep } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { trackEvent } from "@/lib/quiz";
import { consentSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const parsed = consentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please accept the privacy policy to continue." }, { status: 400 });
  }

  const { sessionId, userId, accepted } = parsed.data;
  const session = await prisma.quizSession.findFirst({ where: { id: sessionId, userId } });
  if (!session) return NextResponse.json({ error: "Quiz session was not found." }, { status: 404 });

  await prisma.$transaction([
    prisma.privacyConsent.upsert({
      where: { sessionId },
      create: {
        sessionId,
        userId,
        accepted,
        acceptedAt: new Date()
      },
      update: {
        accepted,
        acceptedAt: new Date()
      }
    }),
    prisma.quizSession.update({
      where: { id: sessionId },
      data: { currentStep: QuizSessionStep.QUIZ }
    })
  ]);

  await trackEvent({ type: "privacy_accepted", step: QuizSessionStep.QUIZ, userId, sessionId });
  return NextResponse.json({ ok: true });
}
