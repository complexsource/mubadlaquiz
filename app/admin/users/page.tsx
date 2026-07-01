import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AdminRole } from "@prisma/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminTable, Td, Th } from "@/components/admin/AdminTable";
import { getCurrentAdmin, hashPassword, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function createAdminUser(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "VIEWER") as AdminRole;

  if (!email || !firstName || !lastName || password.length < 8) return;

  await prisma.adminUser.create({
    data: {
      email,
      firstName,
      lastName,
      passwordHash: hashPassword(password),
      role
    }
  });
  revalidatePath("/admin/users");
}

async function updateAdminUser(formData: FormData) {
  "use server";
  const current = await requireAdmin([AdminRole.ADMIN]);
  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "VIEWER") as AdminRole;
  const isActive = formData.get("isActive") === "on";

  await prisma.adminUser.update({
    where: { id },
    data: {
      role,
      isActive: id === current.id ? true : isActive
    }
  });
  revalidatePath("/admin/users");
}

async function deleteAdminUser(formData: FormData) {
  "use server";
  const current = await requireAdmin([AdminRole.ADMIN]);
  const id = String(formData.get("id") ?? "");
  if (id === current.id) return;
  await prisma.adminUser.delete({ where: { id } });
  revalidatePath("/admin/users");
}

export default async function AdminUsersPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  const canEdit = admin.role === AdminRole.ADMIN;

  const [admins, participants] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.quizUser.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        sessions: {
          orderBy: { startedAt: "desc" },
          take: 1,
          include: { result: true, couponIssue: { include: { coupon: true } } }
        }
      }
    })
  ]);

  return (
    <AdminShell admin={admin}>
      <div className="mb-7">
        <p className="text-sm font-black uppercase text-court">Access Control</p>
        <h1 className="text-3xl font-black">User Management</h1>
      </div>

      {canEdit ? (
        <form action={createAdminUser} className="mb-8 grid gap-4 rounded-md border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-5">
          <input name="firstName" required placeholder="First name" className="h-11 rounded-md border border-slate-300 px-3" />
          <input name="lastName" required placeholder="Last name" className="h-11 rounded-md border border-slate-300 px-3" />
          <input name="email" type="email" required placeholder="Email" className="h-11 rounded-md border border-slate-300 px-3" />
          <input name="password" type="password" required minLength={8} placeholder="Password" className="h-11 rounded-md border border-slate-300 px-3" />
          <div className="flex gap-2">
            <select name="role" className="h-11 flex-1 rounded-md border border-slate-300 px-3">
              <option value="ADMIN">Admin</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <button className="h-11 rounded-md bg-clay px-4 font-black text-white">Add</button>
          </div>
        </form>
      ) : (
        <p className="mb-8 rounded-md border border-slate-200 bg-white p-4 text-sm font-bold text-slate-600">
          Viewer access is read-only.
        </p>
      )}

      <section className="mb-10">
        <h2 className="mb-3 text-xl font-black">Admin Users</h2>
        <AdminTable>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Role</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {admins.map((item) => (
              <tr key={item.id}>
                <Td>{item.firstName} {item.lastName}</Td>
                <Td>{item.email}</Td>
                <Td>{item.role}</Td>
                <Td>{item.isActive ? "Active" : "Inactive"}</Td>
                <Td>
                  {canEdit ? (
                    <div className="flex flex-wrap gap-2">
                      <form action={updateAdminUser} className="flex gap-2">
                        <input type="hidden" name="id" value={item.id} />
                        <select name="role" defaultValue={item.role} className="h-9 rounded-md border border-slate-300 px-2">
                          <option value="ADMIN">Admin</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <label className="inline-flex items-center gap-2 text-xs font-bold">
                          <input name="isActive" type="checkbox" defaultChecked={item.isActive} disabled={item.id === admin.id} />
                          Active
                        </label>
                        <button className="h-9 rounded-md bg-court px-3 text-xs font-black text-white">Save</button>
                      </form>
                      <form action={deleteAdminUser}>
                        <input type="hidden" name="id" value={item.id} />
                        <button disabled={item.id === admin.id} className="h-9 rounded-md bg-red-600 px-3 text-xs font-black text-white disabled:opacity-40">
                          Delete
                        </button>
                      </form>
                    </div>
                  ) : (
                    "Read only"
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-black">Quiz Participants</h2>
        <AdminTable>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Latest step</Th>
              <Th>Score</Th>
              <Th>Coupon</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {participants.map((participant) => {
              const session = participant.sessions[0];
              return (
                <tr key={participant.id}>
                  <Td>{participant.firstName} {participant.lastName}</Td>
                  <Td>{participant.email}</Td>
                  <Td>{session?.currentStep ?? "No session"}</Td>
                  <Td>{session?.result ? `${session.result.correctAnswers}/${session.result.totalQuestions}` : "-"}</Td>
                  <Td>{session?.couponIssue?.coupon.code ?? "-"}</Td>
                </tr>
              );
            })}
          </tbody>
        </AdminTable>
      </section>
    </AdminShell>
  );
}
