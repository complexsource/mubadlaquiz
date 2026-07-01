import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AdminRole } from "@prisma/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminTable, Td, Th } from "@/components/admin/AdminTable";
import { getCurrentAdmin, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function updateSiteContent(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const key = String(formData.get("key") ?? "");
  await prisma.siteContent.upsert({
    where: { key },
    create: {
      key,
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      ctaPrimary: String(formData.get("ctaPrimary") ?? "") || null,
      ctaSecondary: String(formData.get("ctaSecondary") ?? "") || null
    },
    update: {
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      ctaPrimary: String(formData.get("ctaPrimary") ?? "") || null,
      ctaSecondary: String(formData.get("ctaSecondary") ?? "") || null
    }
  });
  revalidatePath("/admin/content");
  revalidatePath("/quiz");
}

async function createQuestion(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const prompt = String(formData.get("prompt") ?? "").trim();
  if (!prompt) return;
  const correctIndex = Number(formData.get("correctIndex") ?? 0);
  const optionLabels = [0, 1, 2, 3]
    .map((index) => String(formData.get(`option${index}`) ?? "").trim())
    .filter(Boolean);
  if (optionLabels.length < 2) return;

  await prisma.quizQuestion.create({
    data: {
      prompt,
      helperText: String(formData.get("helperText") ?? "").trim() || null,
      order: Number(formData.get("order") ?? 1),
      options: {
        create: optionLabels.map((label, index) => ({
          label,
          value: label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
          order: index + 1,
          isCorrect: index === correctIndex
        }))
      }
    }
  });
  revalidatePath("/admin/content");
  revalidatePath("/quiz");
}

async function updateQuestion(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const id = String(formData.get("id") ?? "");
  const optionIds = String(formData.get("optionIds") ?? "").split(",").filter(Boolean);
  const correctOption = String(formData.get("correctOption") ?? "");

  await prisma.$transaction([
    prisma.quizQuestion.update({
      where: { id },
      data: {
        prompt: String(formData.get("prompt") ?? "").trim(),
        helperText: String(formData.get("helperText") ?? "").trim() || null,
        order: Number(formData.get("order") ?? 1),
        isActive: formData.get("isActive") === "on"
      }
    }),
    ...optionIds.map((optionId, index) =>
      prisma.answerOption.update({
        where: { id: optionId },
        data: {
          label: String(formData.get(`option-${optionId}`) ?? "").trim(),
          value: String(formData.get(`option-${optionId}`) ?? "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, ""),
          order: index + 1,
          isCorrect: optionId === correctOption
        }
      })
    )
  ]);
  revalidatePath("/admin/content");
  revalidatePath("/quiz");
}

async function deleteQuestion(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  await prisma.quizQuestion.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/content");
  revalidatePath("/quiz");
}

async function createSurveyQuestion(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const prompt = String(formData.get("prompt") ?? "").trim();
  if (!prompt) return;
  const optionLines = String(formData.get("options") ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  await prisma.surveyQuestion.create({
    data: {
      prompt,
      type: optionLines.length ? "single" : "text",
      options: optionLines.length ? optionLines : undefined,
      order: Number(formData.get("order") ?? 1)
    }
  });
  revalidatePath("/admin/content");
  revalidatePath("/admin/surveys");
  revalidatePath("/quiz");
}

async function updateSurveyQuestion(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const optionLines = String(formData.get("options") ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  await prisma.surveyQuestion.update({
    where: { id: String(formData.get("id") ?? "") },
    data: {
      prompt: String(formData.get("prompt") ?? "").trim(),
      type: optionLines.length ? "single" : "text",
      options: optionLines.length ? optionLines : undefined,
      order: Number(formData.get("order") ?? 1),
      isActive: formData.get("isActive") === "on"
    }
  });
  revalidatePath("/admin/content");
  revalidatePath("/admin/surveys");
  revalidatePath("/quiz");
}

async function deleteSurveyQuestion(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  await prisma.surveyQuestion.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/content");
  revalidatePath("/admin/surveys");
  revalidatePath("/quiz");
}

async function createScoreParameter(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  await prisma.scoreParameter.create({
    data: {
      minScore: Number(formData.get("minScore") ?? 0),
      maxScore: Number(formData.get("maxScore") ?? 100),
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim()
    }
  });
  revalidatePath("/admin/content");
}

async function deleteScoreParameter(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  await prisma.scoreParameter.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/content");
}

function inputClass(extra = "") {
  return `min-h-11 rounded-md border border-slate-300 px-3 ${extra}`;
}

export default async function AdminContentPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  const canEdit = admin.role === AdminRole.ADMIN;

  const [contents, questions, surveys, scoreParams] = await Promise.all([
    prisma.siteContent.findMany({ orderBy: { key: "asc" } }),
    prisma.quizQuestion.findMany({ orderBy: { order: "asc" }, include: { options: { orderBy: { order: "asc" } } } }),
    prisma.surveyQuestion.findMany({ orderBy: { order: "asc" } }),
    prisma.scoreParameter.findMany({ orderBy: { minScore: "asc" } })
  ]);

  return (
    <AdminShell admin={admin}>
      <div className="mb-7">
        <p className="text-sm font-black uppercase text-court">Dynamic Content</p>
        <h1 className="text-3xl font-black">Content Management</h1>
      </div>

      <section className="mb-10">
        <h2 className="mb-3 text-xl font-black">Screen Copy</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {["start", "privacy", "final"].map((key) => {
            const content = contents.find((item) => item.key === key);
            return (
              <form key={key} action={updateSiteContent} className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
                <input type="hidden" name="key" value={key} />
                <p className="mb-4 text-sm font-black uppercase text-court">{key}</p>
                <input name="title" defaultValue={content?.title} disabled={!canEdit} className={inputClass("mb-3 w-full")} placeholder="Title" />
                <textarea name="body" defaultValue={content?.body} disabled={!canEdit} className="mb-3 min-h-32 w-full rounded-md border border-slate-300 p-3" placeholder="Body" />
                <input name="ctaPrimary" defaultValue={content?.ctaPrimary ?? ""} disabled={!canEdit} className={inputClass("mb-3 w-full")} placeholder="Primary CTA" />
                <input name="ctaSecondary" defaultValue={content?.ctaSecondary ?? ""} disabled={!canEdit} className={inputClass("w-full")} placeholder="Secondary CTA" />
                {canEdit ? <button className="mt-4 h-10 rounded-md bg-court px-4 text-sm font-black text-white">Save</button> : null}
              </form>
            );
          })}
        </div>
      </section>

      <section className="mb-10">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-xl font-black">Quiz Questions</h2>
        </div>
        {canEdit ? (
          <form action={createQuestion} className="mb-5 grid gap-3 rounded-md border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-2">
            <input name="prompt" required placeholder="Question prompt" className={inputClass("lg:col-span-2")} />
            <input name="helperText" placeholder="Helper text" className={inputClass("lg:col-span-2")} />
            <input name="order" type="number" min="1" defaultValue={questions.length + 1} className={inputClass()} />
            {[0, 1, 2, 3].map((index) => (
              <input key={index} name={`option${index}`} required={index < 2} placeholder={`Option ${index + 1}`} className={inputClass()} />
            ))}
            <select name="correctIndex" className={inputClass()}>
              <option value="0">Option 1 correct</option>
              <option value="1">Option 2 correct</option>
              <option value="2">Option 3 correct</option>
              <option value="3">Option 4 correct</option>
            </select>
            <button className="h-11 rounded-md bg-clay px-4 font-black text-white">Add Question</button>
          </form>
        ) : null}

        <div className="grid gap-5">
          {questions.map((question) => (
            <form key={question.id} action={updateQuestion} className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
              <input type="hidden" name="id" value={question.id} />
              <input type="hidden" name="optionIds" value={question.options.map((option) => option.id).join(",")} />
              <div className="grid gap-3 lg:grid-cols-[90px_1fr]">
                <input name="order" type="number" defaultValue={question.order} disabled={!canEdit} className={inputClass()} />
                <input name="prompt" defaultValue={question.prompt} disabled={!canEdit} className={inputClass()} />
                <div />
                <input name="helperText" defaultValue={question.helperText ?? ""} disabled={!canEdit} className={inputClass()} />
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {question.options.map((option) => (
                  <label key={option.id} className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
                    <input type="radio" name="correctOption" value={option.id} defaultChecked={option.isCorrect} disabled={!canEdit} />
                    <input name={`option-${option.id}`} defaultValue={option.label} disabled={!canEdit} className="min-h-10 flex-1 rounded-md border border-slate-300 px-3" />
                  </label>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-bold">
                  <input name="isActive" type="checkbox" defaultChecked={question.isActive} disabled={!canEdit} />
                  Active
                </label>
                {canEdit ? <button className="h-10 rounded-md bg-court px-4 text-sm font-black text-white">Save</button> : null}
                {canEdit ? (
                  <button formAction={deleteQuestion} className="h-10 rounded-md bg-red-600 px-4 text-sm font-black text-white">
                    Delete
                  </button>
                ) : null}
              </div>
            </form>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-xl font-black">Survey Questions</h2>
        {canEdit ? (
          <form action={createSurveyQuestion} className="mb-5 grid gap-3 rounded-md border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-[1fr_120px]">
            <input name="prompt" required placeholder="Survey prompt" className={inputClass()} />
            <input name="order" type="number" min="1" defaultValue={surveys.length + 1} className={inputClass()} />
            <textarea name="options" placeholder="Optional choices, one per line" className="min-h-24 rounded-md border border-slate-300 p-3 lg:col-span-2" />
            <button className="h-11 rounded-md bg-clay px-4 font-black text-white lg:col-span-2">Add Survey Question</button>
          </form>
        ) : null}

        <div className="grid gap-4">
          {surveys.map((survey) => (
            <form key={survey.id} action={updateSurveyQuestion} className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
              <input type="hidden" name="id" value={survey.id} />
              <div className="grid gap-3 lg:grid-cols-[90px_1fr]">
                <input name="order" type="number" defaultValue={survey.order} disabled={!canEdit} className={inputClass()} />
                <input name="prompt" defaultValue={survey.prompt} disabled={!canEdit} className={inputClass()} />
              </div>
              <textarea
                name="options"
                defaultValue={Array.isArray(survey.options) ? survey.options.join("\n") : ""}
                disabled={!canEdit}
                className="mt-3 min-h-24 w-full rounded-md border border-slate-300 p-3"
                placeholder="Optional choices, one per line"
              />
              <div className="mt-3 flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-bold">
                  <input name="isActive" type="checkbox" defaultChecked={survey.isActive} disabled={!canEdit} />
                  Active
                </label>
                {canEdit ? <button className="h-10 rounded-md bg-court px-4 text-sm font-black text-white">Save</button> : null}
                {canEdit ? (
                  <button formAction={deleteSurveyQuestion} className="h-10 rounded-md bg-red-600 px-4 text-sm font-black text-white">
                    Delete
                  </button>
                ) : null}
              </div>
            </form>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-black">Score Parameters</h2>
        {canEdit ? (
          <form action={createScoreParameter} className="mb-5 grid gap-3 rounded-md border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-[100px_100px_1fr_2fr_auto]">
            <input name="minScore" type="number" min="0" max="100" placeholder="Min" className={inputClass()} />
            <input name="maxScore" type="number" min="0" max="100" placeholder="Max" className={inputClass()} />
            <input name="title" required placeholder="Tier title" className={inputClass()} />
            <input name="description" required placeholder="Tier description" className={inputClass()} />
            <button className="h-11 rounded-md bg-clay px-4 font-black text-white">Add</button>
          </form>
        ) : null}
        <AdminTable>
          <thead>
            <tr>
              <Th>Range</Th>
              <Th>Title</Th>
              <Th>Description</Th>
              <Th>Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {scoreParams.map((param) => (
              <tr key={param.id}>
                <Td>{param.minScore}% - {param.maxScore}%</Td>
                <Td>{param.title}</Td>
                <Td>{param.description}</Td>
                <Td>
                  {canEdit ? (
                    <form action={deleteScoreParameter}>
                      <input type="hidden" name="id" value={param.id} />
                      <button className="h-9 rounded-md bg-red-600 px-3 text-xs font-black text-white">Delete</button>
                    </form>
                  ) : "Read only"}
                </Td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>
    </AdminShell>
  );
}
