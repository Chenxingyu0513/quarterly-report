interface ChapterBadgeProps {
  number: string;
  title: string;
}

export default function ChapterBadge({ number, title }: ChapterBadgeProps) {
  return (
    <div className="absolute -top-10 right-0 z-20 rounded-full border border-border-subtle bg-black/25 px-5 py-2 text-l4-sm font-bold tracking-[0.12em] text-text-muted backdrop-blur-md">
      <span className="text-accent-strong">{number}</span>
      <span className="mx-2 text-border-strong">/</span>
      <span>{title}</span>
    </div>
  );
}
