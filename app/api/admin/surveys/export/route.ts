import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  await requireAdmin();
  const answers = await prisma.surveyAnswer.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: true,
      question: true,
      session: { include: { result: true, couponIssue: { include: { coupon: true } } } }
    }
  });

  const rows = [
    ["submitted_at", "first_name", "last_name", "email", "question", "answer", "score", "coupon_code"],
    ...answers.map((answer) => [
      answer.createdAt.toISOString(),
      answer.user.firstName,
      answer.user.lastName,
      answer.user.email,
      answer.question.prompt,
      answer.value,
      answer.session.result
        ? `${answer.session.result.correctAnswers}/${answer.session.result.totalQuestions}`
        : "",
      answer.session.couponIssue?.coupon.code ?? ""
    ])
  ];

  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="survey-responses.csv"`
    }
  });
}
