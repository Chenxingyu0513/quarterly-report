"use client";

import Link from "next/link";

interface PrintButtonProps {
  href?: string;
}

export default function PrintButton({ href }: PrintButtonProps) {
  const cls = "rounded-md bg-white/5 px-2 py-1 text-l4-xs font-bold text-white/50 transition hover:bg-white/10 hover:text-white/70 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-l4-xs";

  if (href) {
    return (
      <Link href={href} className={cls}>
        打印
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cls}
    >
      打印
    </button>
  );
}
