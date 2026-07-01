import { redirect } from "next/navigation";
import { CouponStatus } from "@prisma/client";
import { AdminCard } from "@/components/admin/AdminCard";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminTable, Td, Th } from "@/components/admin/AdminTable";
import { getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function pct(value: number, total: number) {
  if (!total) return "0%";
  return `${Math.round((value / total) * 100)}%`;
}

export default async function AdminDashboardPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const [
    totalUsers,
    totalStarts,
    totalCompletions,
    averageScore,
    correctAnswers,
    incorrectAnswers,
    questionData,
    surveyResponseCount,
    couponTotals,
    dropOff
  ] = await Promise.all([
    prisma.quizUser.count(),
    prisma.quizSession.count(),
    prisma.quizResult.count(),
    prisma.quizResult.aggregate({ _avg: { scorePercent: true } }),
    prisma.userQuizAnswer.count({ where: { isCorrect: true } }),
    prisma.userQuizAnswer.count({ where: { isCorrect: false } }),
    prisma.quizQuestion.findMany({
      orderBy: { order: "asc" },
      include: {
        answers: {
          select: { isCorrect: true }
        }
      }
    }),
    prisma.surveyAnswer.count(),
    prisma.couponCode.groupBy({ by: ["status"], _count: true }),
    prisma.quizSession.groupBy({ by: ["currentStep"], _count: true })
  ]);

  const couponCount = (status: CouponStatus) =>
    couponTotals.find((item) => item.status === status)?._count ?? 0;
  const totalCoupons = couponTotals.reduce((sum, item) => sum + item._count, 0);

  return (
    <AdminShell admin={admin}>
      <div className="mb-7">
        <p className="text-sm font-black uppercase text-court">Analytics</p>
        <h1 className="text-3xl font-black text-ink">Dashboard</h1>
      </div>

      <section className="admin-grid">
        <AdminCard title="Total users" value={totalUsers} />
        <AdminCard title="Quiz starts" value={totalStarts} />
        <AdminCard title="Quiz completions" value={totalCompletions} detail={`${pct(totalCompletions, totalStarts)} completion rate`} tone="good" />
        <AdminCard title="Average score" value={`${Math.round(averageScore._avg.scorePercent ?? 0)}%`} />
        <AdminCard title="Correct answers" value={correctAnswers} />
        <AdminCard title="Incorrect answers" value={incorrectAnswers} tone="warn" />
        <AdminCard title="Survey responses" value={surveyResponseCount} />
        <AdminCard title="Coupons issued" value={couponCount(CouponStatus.ISSUED) + couponCount(CouponStatus.COPIED)} detail={`${couponCount(CouponStatus.AVAILABLE)} remaining`} />
        <AdminCard title="Coupons copied" value={couponCount(CouponStatus.COPIED)} />
        <AdminCard title="Total coupons" value={totalCoupons} />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl font-black">Question-wise Performance</h2>
          <AdminTable>
            <thead>
              <tr>
                <Th>Question</Th>
                <Th>Correct</Th>
                <Th>Incorrect</Th>
                <Th>Accuracy</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {questionData.map((question) => {
                const correct = question.answers.filter((answer) => answer.isCorrect).length;
                const incorrect = question.answers.length - correct;
                return (
                  <tr key={question.id}>
                    <Td>{question.prompt}</Td>
                    <Td>{correct}</Td>
                    <Td>{incorrect}</Td>
                    <Td>{pct(correct, question.answers.length)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </AdminTable>
        </div>

        <div>
          <h2 className="mb-3 text-xl font-black">Drop-off by Step</h2>
          <AdminTable>
            <thead>
              <tr>
                <Th>Step</Th>
                <Th>Sessions</Th>
                <Th>Share</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dropOff.map((item) => (
                <tr key={item.currentStep}>
                  <Td>{item.currentStep}</Td>
                  <Td>{item._count}</Td>
                  <Td>{pct(item._count, totalStarts)}</Td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        </div>
      </section>
    </AdminShell>
  );
}
