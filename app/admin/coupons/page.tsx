import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AdminRole, CouponStatus } from "@prisma/client";
import { AdminCard } from "@/components/admin/AdminCard";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminTable, Td, Th } from "@/components/admin/AdminTable";
import { getCurrentAdmin, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function addCoupon(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const batchLabel = String(formData.get("batchLabel") ?? "").trim() || null;
  if (!code) return;
  await prisma.couponCode.create({ data: { code, batchLabel } });
  revalidatePath("/admin/coupons");
}

async function bulkUploadCoupons(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const batchLabel = String(formData.get("batchLabel") ?? "").trim() || null;
  const codes = String(formData.get("codes") ?? "")
    .split(/\r?\n|,/)
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
  if (!codes.length) return;
  await prisma.couponCode.createMany({
    data: codes.map((code) => ({ code, batchLabel })),
    skipDuplicates: true
  });
  revalidatePath("/admin/coupons");
}

async function deleteCoupon(formData: FormData) {
  "use server";
  await requireAdmin([AdminRole.ADMIN]);
  const id = String(formData.get("id") ?? "");
  await prisma.couponCode.delete({ where: { id } });
  revalidatePath("/admin/coupons");
}

export default async function AdminCouponsPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  const canEdit = admin.role === AdminRole.ADMIN;

  const [couponGroups, coupons] = await Promise.all([
    prisma.couponCode.groupBy({ by: ["status"], _count: true }),
    prisma.couponCode.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: { issue: { include: { user: true, session: { include: { result: true } } } } }
    })
  ]);

  const statusCount = (status: CouponStatus) =>
    couponGroups.find((group) => group.status === status)?._count ?? 0;
  const total = couponGroups.reduce((sum, group) => sum + group._count, 0);

  return (
    <AdminShell admin={admin}>
      <div className="mb-7">
        <p className="text-sm font-black uppercase text-court">Rewards</p>
        <h1 className="text-3xl font-black">Coupon Management</h1>
      </div>

      <section className="admin-grid mb-8">
        <AdminCard title="Total coupons" value={total} />
        <AdminCard title="Available" value={statusCount(CouponStatus.AVAILABLE)} tone="good" />
        <AdminCard title="Issued" value={statusCount(CouponStatus.ISSUED)} />
        <AdminCard title="Copied" value={statusCount(CouponStatus.COPIED)} />
      </section>

      {canEdit ? (
        <section className="mb-8 grid gap-5 lg:grid-cols-2">
          <form action={addCoupon} className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-xl font-black">Add Coupon</h2>
            <input name="code" required placeholder="Coupon code" className="mb-3 h-11 w-full rounded-md border border-slate-300 px-3" />
            <input name="batchLabel" placeholder="Batch label" className="mb-4 h-11 w-full rounded-md border border-slate-300 px-3" />
            <button className="h-11 rounded-md bg-clay px-4 font-black text-white">Add Code</button>
          </form>

          <form action={bulkUploadCoupons} className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-xl font-black">Bulk Upload</h2>
            <input name="batchLabel" placeholder="Batch label" className="mb-3 h-11 w-full rounded-md border border-slate-300 px-3" />
            <textarea name="codes" required placeholder="Paste one code per line or comma-separated" className="mb-4 min-h-32 w-full rounded-md border border-slate-300 p-3" />
            <button className="h-11 rounded-md bg-clay px-4 font-black text-white">Upload Codes</button>
          </form>
        </section>
      ) : (
        <p className="mb-8 rounded-md border border-slate-200 bg-white p-4 text-sm font-bold text-slate-600">
          Viewer access is read-only.
        </p>
      )}

      <AdminTable>
        <thead>
          <tr>
            <Th>Code</Th>
            <Th>Status</Th>
            <Th>Batch</Th>
            <Th>Issued To</Th>
            <Th>Issued</Th>
            <Th>Copied</Th>
            <Th>Actions</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {coupons.map((coupon) => (
            <tr key={coupon.id}>
              <Td><span className="font-black">{coupon.code}</span></Td>
              <Td>{coupon.status}</Td>
              <Td>{coupon.batchLabel ?? "-"}</Td>
              <Td>{coupon.issue?.user ? `${coupon.issue.user.firstName} ${coupon.issue.user.lastName}` : "-"}</Td>
              <Td>{coupon.issuedAt ? coupon.issuedAt.toLocaleString() : "-"}</Td>
              <Td>{coupon.copiedAt ? coupon.copiedAt.toLocaleString() : "-"}</Td>
              <Td>
                {canEdit && coupon.status === CouponStatus.AVAILABLE ? (
                  <form action={deleteCoupon}>
                    <input type="hidden" name="id" value={coupon.id} />
                    <button className="h-9 rounded-md bg-red-600 px-3 text-xs font-black text-white">Delete</button>
                  </form>
                ) : (
                  "Locked"
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </AdminTable>
    </AdminShell>
  );
}
