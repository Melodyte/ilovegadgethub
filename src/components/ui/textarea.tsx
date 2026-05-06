import { cn } from "@/lib/utils";

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(
        "w-full rounded-[1.2rem] border border-research-border bg-research-elevated px-4 py-3 text-sm text-research-text outline-none transition-all placeholder:text-research-textMuted focus:border-primary/50 focus:ring-4 focus:ring-primary/10",
        props.className,
      )}
    />
  );
}

