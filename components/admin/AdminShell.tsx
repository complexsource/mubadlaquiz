import Link from "next/link";
import { BarChart3, FileQuestion, Gift, LogOut, Shield, Users } from "lucide-react";
import type { AdminUser } from "@prisma/client";

const nav = [
  { href: "/admin", label: "Analytics", icon: BarChart3 },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/content", label: "Content", icon: FileQuestion },
  { href: "/admin/surveys", label: "Surveys", icon: Shield },
  { href: "/admin/coupons", label: "Coupons", icon: Gift }
];

export function AdminShell({ admin, children }: { admin: AdminUser; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-100 text-ink">
      <aside className="fixed inset-x-0 top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur lg:bottom-0 lg:right-auto lg:w-72 lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between px-5 lg:h-auto lg:flex-col lg:items-start lg:gap-8 lg:px-6 lg:py-7">
          <div>
            <p className="text-sm font-black uppercase text-court">Mubadala Quiz</p>
            <p className="text-xs font-semibold text-slate-500">Admin console</p>
          </div>
          <form action="/api/admin/auth/logout" method="post">
            <button className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </form>
        </div>
        <nav className="hidden px-4 lg:block">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="mb-1 flex items-center gap-3 rounded-md px-3 py-3 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden border-t border-slate-200 px-6 py-5 lg:absolute lg:bottom-0 lg:block lg:w-full">
          <p className="text-sm font-black">{admin.firstName} {admin.lastName}</p>
          <p className="text-xs text-slate-500">{admin.email}</p>
          <span className="mt-3 inline-flex rounded-full bg-court/10 px-3 py-1 text-xs font-black text-court">
            {admin.role}
          </span>
        </div>
      </aside>
      <div className="pt-20 lg:pl-72 lg:pt-0">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">{children}</div>
      </div>
    </main>
  );
}
