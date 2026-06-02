interface SectionDividerProps {
  number: string;
  title: string;
  subtitle?: string;
}

export default function SectionDivider({ number, title, subtitle }: SectionDividerProps) {
  return (
    <div className="slide-shell relative">
      <div className="absolute -right-24 top-0 h-[32rem] w-[32rem] rounded-full bg-accent/10 blur-3xl" />
      <div className="relative z-10 flex min-h-[70vh] flex-col justify-center">
        <div className="font-mono text-3xl font-bold tracking-[-0.04em] text-accent-strong">{number}</div>
        <h2 className="fluid-heading-lg mt-6 text-text-primary">
          {title}
        </h2>
        {subtitle ? (
          <div className="mt-10 h-px w-full max-w-4xl bg-gradient-to-r from-accent via-border-strong to-transparent" />
        ) : null}
        {subtitle ? <p className="mt-8 max-w-4xl text-3xl leading-relaxed text-text-secondary">{subtitle}</p> : null}
      </div>
    </div>
  );
}
