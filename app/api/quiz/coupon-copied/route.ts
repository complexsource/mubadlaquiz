import { NextResponse } from "next/server";
import { CouponStatus, QuizSessionStep } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { trackEvent } from "@/lib/quiz";
import { couponCopiedSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const parsed = couponCopiedSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Coupon was not found." }, { status: 400 });
  }

  const { sessionId, userId } = parsed.data;
  const issue = await prisma.couponIssue.findFirst({
    where: { sessionId, userId },
    include: { coupon: true }
  });

  if (!issue) return NextResponse.json({ error: "Coupon was not found." }, { status: 404 });

  const copiedAt = new Date();
  await prisma.$transaction([
    prisma.couponIssue.update({
      where: { id: issue.id },
      data: { copiedAt }
    }),
    prisma.couponCode.update({
      where: { id: issue.couponId },
      data: {
        status: CouponStatus.COPIED,
        copiedAt
      }
    })
  ]);

  await trackEvent({ type: "coupon_copied", step: QuizSessionStep.COMPLETE, userId, sessionId });
  return NextResponse.json({ ok: true });
}
