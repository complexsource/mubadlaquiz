import { NextResponse } from "next/server";
import { QuizSessionStep } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { trackEvent } from "@/lib/quiz";
import { userDetailsSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = userDetailsSchema.safeParse(body);

  if (!parsed.success) {
    const errors = Object.fromEntries(
      parsed.error.issues.map((issue) => [issue.path.join("."), issue.message])
    );
    return NextResponse.json({ error: JSON.stringify(errors) }, { status: 400 });
  }

  const { firstName, lastName, email } = parsed.data;

  const { user, session } = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.quizUser.create({
      data: {
        firstName,
        lastName,
        email: email.toLowerCase()
      }
    });

    const createdSession = await tx.quizSession.create({
      data: {
        userId: createdUser.id,
        currentStep: QuizSessionStep.PRIVACY
      }
    });

    return { user: createdUser, session: createdSession };
  });

  await trackEvent({
    type: "quiz_started",
    step: QuizSessionStep.PRIVACY,
    userId: user.id,
    sessionId: session.id
  });

  return NextResponse.json({ userId: user.id, sessionId: session.id });
}
