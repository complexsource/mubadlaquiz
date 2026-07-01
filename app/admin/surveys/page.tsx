import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminTable, Td, Th } from "@/components/admin/AdminTable";
import { ButtonLink } from "@/components/ui/Button";
import { getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminSurveysPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const questions = await prisma.surveyQuestion.findMany({
    orderBy: { order: "asc" },
    include: {
      answers: {
        orderBy: { createdAt: "desc" },
        include: {
          user: true,
          session: {
            include: { result: true }
          }
        }
      }
    }
  });

  return (
    <AdminShell admin={admin}>
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-black uppercase text-court">Survey</p>
          <h1 className="text-3xl font-black">Survey Responses</h1>
        </div>
        <ButtonLink href="/api/admin/surveys/export" size="sm">
          <Download className="h-4 w-4" />
          Export CSV
        </ButtonLink>
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {questions.map((question) => (
          <a key={question.id} href={`#${question.id}`} className="whitespace-nowrap rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-black text-court">
            Q{question.order}
          </a>
        ))}
      </div>

      <div className="grid gap-8">
        {questions.map((question) => {
          const counts = question.answers.reduce<Record<string, number>>((acc, answer) => {
            acc[answer.value] = (acc[answer.value] ?? 0) + 1;
            return acc;
          }, {});

          return (
            <section id={question.id} key={question.id}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">{question.prompt}</h2>
                  <p className="text-sm font-bold text-slate-500">{question.answers.length} responses</p>
                </div>
              </div>

              <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(counts).slice(0, 8).map(([value, count]) => (
                  <div key={value} className="rounded-md border border-slate-200 bg-white p-4">
                    <p className="truncate text-sm font-bold text-slate-500">{value}</p>
                    <p className="mt-2 text-2xl font-black">{count}</p>
                  </div>
                ))}
              </div>

              <AdminTable>
                <thead>
                  <tr>
                    <Th>User</Th>
                    <Th>Email</Th>
                    <Th>Answer</Th>
                    <Th>Score</Th>
                    <Th>Submitted</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {question.answers.map((answer) => (
                    <tr key={answer.id}>
                      <Td>{answer.user.firstName} {answer.user.lastName}</Td>
                      <Td>{answer.user.email}</Td>
                      <Td>{answer.value}</Td>
                      <Td>{answer.session.result ? `${answer.session.result.correctAnswers}/${answer.session.result.totalQuestions}` : "-"}</Td>
                      <Td>{answer.createdAt.toLocaleString()}</Td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            </section>
          );
        })}
      </div>
    </AdminShell>
  );
}
