"use client";

export default function EndSlide() {
  return (
    <div className="slide-shell relative">
      <div className="absolute -right-28 top-4 h-[36rem] w-[36rem] rounded-full bg-accent/10 blur-3xl" />
      <div className="absolute -left-28 bottom-0 h-[24rem] w-[24rem] rounded-full bg-warning/10 blur-3xl" />

      <div className="relative z-10 flex min-h-[70vh] flex-col justify-center">
        <div className="section-kicker">结束</div>
        <h2 className="fluid-heading-xl text-text-primary">
          谢谢
        </h2>
        <div className="mt-12 h-px w-full max-w-5xl bg-gradient-to-r from-accent via-border-strong to-transparent" />
        <div className="mt-8 text-l2 tracking-[-0.03em] text-text-secondary">
          2026年第一季度 · 客服区抄收质量工作汇总 · 质控部门
        </div>
      </div>
    </div>
  );
}
