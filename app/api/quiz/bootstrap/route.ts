import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [contents, questions, surveyQuestions] = await Promise.all([
    prisma.siteContent.findMany(),
    prisma.quizQuestion.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
      include: {
        options: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            label: true,
            value: true,
            order: true
          }
        }
      }
    }),
    prisma.surveyQuestion.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" }
    })
  ]);

  return NextResponse.json({
    content: Object.fromEntries(contents.map((item) => [item.key, item])),
    questions,
    surveyQuestions
  });
}
