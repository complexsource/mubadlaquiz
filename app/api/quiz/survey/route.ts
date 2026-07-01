import { NextResponse } from "next/server";
import { QuizSessionStep } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { trackEvent } from "@/lib/quiz";
import { surveySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const parsed = surveySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please answer every survey question." }, { status: 400 });
  }

  const { sessionId, userId, answers } = parsed.data;
  const [session, activeQuestions] = await Promise.all([
    prisma.quizSession.findFirst({ where: { id: sessionId, userId } }),
    prisma.surveyQuestion.findMany({ where: { isActive: true }, select: { id: true } })
  ]);

  if (!session) return NextResponse.json({ error: "Quiz session was not found." }, { status: 404 });

  const expected = new Set(activeQuestions.map((question) => question.id));
  const provided = new Map(answers.map((answer) => [answer.questionId, answer.value.trim()]));

  if ([...expected].some((questionId) => !provided.get(questionId))) {
    return NextResponse.json({ error: "Please answer every survey question." }, { status: 400 });
  }

  await prisma.$transaction([
    ...[...expected].map((questionId) =>
      prisma.surveyAnswer.upsert({
        where: { sessionId_questionId: { sessionId, questionId } },
        create: {
          sessionId,
          userId,
          questionId,
          value: provided.get(questionId) ?? ""
        },
        update: {
          value: provided.get(questionId) ?? ""
        }
      })
    ),
    prisma.quizSession.update({
      where: { id: sessionId },
      data: { currentStep: QuizSessionStep.FINAL }
    })
  ]);

  await trackEvent({ type: "survey_completed", step: QuizSessionStep.FINAL, userId, sessionId });
  return NextResponse.json({ ok: true });
}
