import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createAdminToken, getCurrentAdmin, setAdminCookie, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function login(formData: FormData) {
  "use server";

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const admin = await prisma.adminUser.findUnique({ where: { email } });

  if (!admin || !admin.isActive || !verifyPassword(password, admin.passwordHash)) {
    redirect("/admin/login?error=Invalid%20email%20or%20password");
  }

  const token = createAdminToken({
    id: admin.id,
    email: admin.email,
    role: admin.role
  });
  setAdminCookie(token);
  redirect("/admin");
}

export default async function AdminLoginPage({
  searchParams
}: {
  searchParams?: { error?: string };
}) {
  const admin = await getCurrentAdmin();
  if (admin) redirect("/admin");

  return (
    <main className="quiz-bg flex min-h-screen items-center justify-center px-4 py-10">
      <div className="court-lines fixed inset-0 opacity-70" aria-hidden />
      <form action={login} className="relative w-full max-w-md rounded-md border border-white/15 bg-ink/75 p-7 text-white shadow-quiz backdrop-blur">
        <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-md bg-clay">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-3xl font-black">Admin Login</h1>
        <p className="mt-2 text-sm leading-6 text-white/70">Sign in to manage quiz content, coupons, and analytics.</p>
        {searchParams?.error ? (
          <div className="mt-5 rounded-md border border-sun/40 bg-sun/15 px-4 py-3 text-sm font-bold text-sun">
            {searchParams.error}
          </div>
        ) : null}
        <label className="mt-6 block">
          <span className="mb-2 block text-sm font-bold">Email</span>
          <input name="email" type="email" required className="h-12 w-full rounded-md border border-white/20 px-4 text-ink outline-none focus:border-sun focus:ring-2 focus:ring-sun/40" />
        </label>
        <label className="mt-4 block">
          <span className="mb-2 block text-sm font-bold">Password</span>
          <input name="password" type="password" required className="h-12 w-full rounded-md border border-white/20 px-4 text-ink outline-none focus:border-sun focus:ring-2 focus:ring-sun/40" />
        </label>
        <button className="mt-7 h-12 w-full rounded-md bg-clay font-black text-white hover:bg-[#e35f3d]">
          Sign In
        </button>
        <p className="mt-5 text-xs text-white/50">Seed login: admin@example.com / Admin123!</p>
      </form>
    </main>
  );
}
