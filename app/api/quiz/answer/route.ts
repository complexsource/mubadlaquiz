import { NextResponse } from "next/server";
import { QuizSessionStep } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { trackEvent } from "@/lib/quiz";
import { answerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const parsed = answerSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please select an answer." }, { status: 400 });
  }

  const { sessionId, userId, questionId, optionId } = parsed.data;
  const [session, option] = await Promise.all([
    prisma.quizSession.findFirst({ where: { id: sessionId, userId } }),
    prisma.answerOption.findFirst({
      where: { id: optionId, questionId, question: { isActive: true } }
    })
  ]);

  if (!session) return NextResponse.json({ error: "Quiz session was not found." }, { status: 404 });
  if (!option) return NextResponse.json({ error: "Selected answer was not found." }, { status: 404 });

  const answer = await prisma.userQuizAnswer.upsert({
    where: { sessionId_questionId: { sessionId, questionId } },
    create: {
      sessionId,
      userId,
      questionId,
      optionId,
      selectedAnswer: option.label,
      isCorrect: option.isCorrect
    },
    update: {
      optionId,
      selectedAnswer: option.label,
      isCorrect: option.isCorrect,
      answeredAt: new Date()
    }
  });

  await trackEvent({
    type: "answer_submitted",
    step: QuizSessionStep.QUIZ,
    userId,
    sessionId,
    metadata: {
      questionId,
      optionId,
      isCorrect: answer.isCorrect
    }
  });

  return NextResponse.json({ isCorrect: answer.isCorrect, selectedAnswer: answer.selectedAnswer });
}
