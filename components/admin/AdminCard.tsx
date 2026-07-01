import { clsx } from "clsx";

export function AdminCard({
  title,
  value,
  detail,
  tone = "default"
}: {
  title: string;
  value: string | number;
  detail?: string;
  tone?: "default" | "good" | "warn";
}) {
  return (
    <div
      className={clsx(
        "rounded-md border bg-white p-5 shadow-sm",
        tone === "good" && "border-court/30",
        tone === "warn" && "border-clay/30",
        tone === "default" && "border-slate-200"
      )}
    >
      <p className="text-sm font-bold text-slate-500">{title}</p>
      <p className="mt-3 text-3xl font-black text-ink">{value}</p>
      {detail ? <p className="mt-2 text-sm text-slate-500">{detail}</p> : null}
    </div>
  );
}
