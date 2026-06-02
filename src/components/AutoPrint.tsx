"use client";

import { useEffect, useState } from "react";

/**
 * Auto-triggers window.print() after all images on the page have loaded and decoded.
 * Shows a loading indicator until ready.
 */
export default function AutoPrint() {
  const [status, setStatus] = useState<"loading" | "ready" | "printed">("loading");

  useEffect(() => {
    let cancelled = false;

    async function waitForImages() {
      const imgs = Array.from(document.querySelectorAll("img"));

      // Filter to images that need loading
      const pending = imgs.filter((img) => !(img.complete && img.naturalWidth > 0));

      if (pending.length === 0) {
        return;
      }

      await Promise.allSettled(
        pending.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete) {
                resolve();
                return;
              }
              img.onload = () => resolve();
              img.onerror = () => resolve();
              setTimeout(() => resolve(), 10000);
            }),
        ),
      );

      // Decode all images
      await Promise.allSettled(imgs.map((img) => img.decode().catch(() => {})));
    }

    waitForImages().then(() => {
      if (cancelled) return;
      setStatus("ready");
      // Small delay to ensure layout is settled
      setTimeout(() => {
        if (!cancelled) {
          window.print();
          setStatus("printed");
        }
      }, 300);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return (
      <div className="fixed inset-0 z-[200] grid place-items-center bg-[#111214]">
        <div className="text-center">
          <div className="text-sm font-bold tracking-[0.18em] text-white/40">正在准备打印...</div>
          <div className="mt-3 h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-accent/60" />
          </div>
        </div>
      </div>
    );
  }

  if (status === "printed") {
    return (
      <div className="fixed bottom-4 right-4 z-[200]">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white/70 backdrop-blur-sm transition hover:bg-white/20"
        >
          重新打印
        </button>
      </div>
    );
  }

  return null;
}
