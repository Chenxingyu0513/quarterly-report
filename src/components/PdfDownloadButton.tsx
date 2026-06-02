"use client";

interface PdfDownloadButtonProps {
  href: string;
}

export default function PdfDownloadButton({ href }: PdfDownloadButtonProps) {
  return (
    <a
      href={href}
      className="rounded-md bg-white/[0.06] px-2 py-1 text-[11px] font-bold text-white/40 transition group-hover:bg-white/[0.10] group-hover:text-white/60"
    >
      PDF
    </a>
  );
}
