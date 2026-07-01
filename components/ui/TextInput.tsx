import { clsx } from "clsx";
import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export function TextInput({ label, error, className, ...props }: Props) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-white">{label}</span>
      <input
        className={clsx(
          "h-12 w-full rounded-md border border-white/20 bg-white/95 px-4 text-base text-ink outline-none transition placeholder:text-slate-400 focus:border-sun focus:ring-2 focus:ring-sun/40",
          error && "border-clay focus:border-clay focus:ring-clay/40",
          className
        )}
        {...props}
      />
      {error ? <span className="mt-2 block text-sm font-semibold text-sun">{error}</span> : null}
    </label>
  );
}
