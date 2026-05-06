import { cn } from "@/lib/utils";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-2xl border border-research-border bg-research-elevated px-4 text-sm text-research-text shadow-sm outline-none transition-all placeholder:text-research-textMuted focus:border-primary/50 focus:ring-4 focus:ring-primary/10 dark:bg-research-elevated",
        props.className,
      )}
    />
  );
}

