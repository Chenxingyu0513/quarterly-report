"use client";

import { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useReportData, useIsPublicArchive } from "@/data/report-context";

interface CasePhotoGalleryProps {
  caseId: number;
  title: string;
  photos?: string[];
}

const placeholderPhotos = Array.from({ length: 4 }, (_, index) => `现场照片 ${index + 1}`);

function getPhotoSrc(photo: string) {
  const match = photo.match(/\/medias\/([^/]+)\/download/);
  if (match?.[1]) return `/api/feishu-media/${encodeURIComponent(match[1])}`;
  return photo;
}

/** 单张图片组件，带失败重试 */
function PhotoImage({
  src,
  alt,
  className,
  eager,
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const handleError = useCallback(() => {
    setError(true);
  }, []);

  const handleRetry = useCallback(() => {
    setError(false);
    setRetryKey((k) => k + 1);
  }, []);

  if (error) {
    return (
      <div
        className={`grid place-items-center bg-black/30 text-center ${className || ""}`}
        onClick={(e) => {
          e.stopPropagation();
          handleRetry();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") handleRetry();
        }}
      >
        <div className="px-2">
          <div className="text-l4-xs font-bold text-text-muted">图片加载失败</div>
          <div className="mt-1 text-l4-xs text-text-muted/60">点击重试</div>
        </div>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={retryKey}
      src={src}
      alt={alt}
      className={className}
      onError={handleError}
      loading={eager ? "eager" : "lazy"}
      decoding={eager ? "sync" : "async"}
    />
  );
}

export default function CasePhotoGallery({ caseId, title, photos = [] }: CasePhotoGalleryProps) {
  const { printMode } = useReportData();
  const isPublicArchive = useIsPublicArchive();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setActiveIndex(null);
      }
      if (event.key === "ArrowLeft" && photos.length > 1) {
        setActiveIndex((prev) => (prev !== null ? (prev - 1 + photos.length) % photos.length : 0));
      }
      if (event.key === "ArrowRight" && photos.length > 1) {
        setActiveIndex((prev) => (prev !== null ? (prev + 1) % photos.length : 0));
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [activeIndex, photos.length]);

  // 公开归档模式：不加载图片，显示明确降级文案
  if (isPublicArchive) {
    return (
      <div className="panel panel-pad">
        <div className="flex items-center justify-between gap-4">
          <div className="text-l4-sm font-bold tracking-[0.18em] text-text-muted">现场照片</div>
          <div className="font-mono text-l4-sm text-text-muted">{photos.length} 张</div>
        </div>
        <div className="mt-5 grid h-48 place-items-center rounded-2xl border border-dashed border-border-strong bg-black/10">
          <div className="px-6 text-center">
            <div className="text-l4-sm font-bold text-text-muted">当前公开版仅提供文字归档，现场图片未公开展示。</div>
          </div>
        </div>
      </div>
    );
  }
  const photoItems = photos.length > 0 ? photos : placeholderPhotos;
  const activePhoto = activeIndex === null ? null : photoItems[activeIndex];
  const activePhotoIndex = activeIndex ?? 0;

  const modal =
    activePhoto !== null
      ? createPortal(
          <div
            className="fixed inset-0 z-[140] grid place-items-center bg-black/78 p-10 backdrop-blur-xl"
            onClick={() => setActiveIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${title} 现场照片放大预览`}
          >
            <div className="w-full max-w-6xl" onClick={(event) => event.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-l4-sm font-bold tracking-[0.18em] text-accent-strong">现场照片</div>
                  <div className="mt-2 text-l3-hero font-bold text-text-primary">{title}</div>
                </div>
                <button
                  className="rounded-full border border-border-strong bg-white/6 px-5 py-3 text-l4 font-bold text-text-secondary transition hover:border-accent hover:text-accent-strong"
                  onClick={() => setActiveIndex(null)}
                  type="button"
                >
                  关闭
                </button>
              </div>

              <div className="relative">
                {/* 左箭头按钮 */}
                {photos.length > 1 && (
                  <button
                    className="absolute left-3 top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-border-strong bg-black/50 text-l3-hero text-text-secondary transition hover:border-accent hover:text-accent-strong"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex((prev) => (prev !== null ? (prev - 1 + photos.length) % photos.length : 0));
                    }}
                    type="button"
                    aria-label="上一张照片"
                  >
                    ‹
                  </button>
                )}

                {/* 右箭头按钮 */}
                {photos.length > 1 && (
                  <button
                    className="absolute right-3 top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-border-strong bg-black/50 text-l3-hero text-text-secondary transition hover:border-accent hover:text-accent-strong"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex((prev) => (prev !== null ? (prev + 1) % photos.length : 0));
                    }}
                    type="button"
                    aria-label="下一张照片"
                  >
                    ›
                  </button>
                )}

                {/* 图片计数器 */}
                {photos.length > 1 && (
                  <div className="absolute right-4 top-4 z-10 rounded-full bg-black/60 px-3 py-1.5 font-mono text-l4-sm font-bold text-text-secondary">
                    {activePhotoIndex + 1} / {photos.length}
                  </div>
                )}

                <div className="grid min-h-[34rem] place-items-center overflow-hidden rounded-3xl border border-border-strong bg-bg-panel shadow-2xl">
                  {photos[activePhotoIndex] ? (
                    <PhotoImage
                      src={getPhotoSrc(activePhoto)}
                      alt={`${title} ${activePhotoIndex + 1}`}
                      className="max-h-[72vh] w-full object-contain"
                      eager={printMode}
                    />
                  ) : (
                    <div className="grid h-[34rem] w-full place-items-center bg-black/20 text-center">
                      <div>
                        <div className="font-mono text-display-hero font-bold text-accent/70">0{activePhotoIndex + 1}</div>
                        <div className="mt-5 text-l3-hero font-bold text-text-primary">后端接入后展示原始现场照片</div>
                        <div className="mt-3 text-l3 text-text-muted">案例编号：{caseId}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 底部缩略图导航 */}
              {photos.length > 1 && (
                <div className="mt-4 flex justify-center gap-2">
                  {photos.map((_, idx) => (
                    <button
                      key={idx}
                      className={`h-2 w-2 rounded-full transition ${
                        idx === activePhotoIndex ? "bg-accent" : "bg-white/30 hover:bg-white/50"
                      }`}
                      onClick={() => setActiveIndex(idx)}
                      type="button"
                      aria-label={`查看第 ${idx + 1} 张照片`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  // 根据照片数量决定布局
  const gridClass =
    photoItems.length <= 2
      ? "mt-5 grid h-64 grid-cols-2 gap-3"
      : "mt-5 grid h-64 grid-cols-2 gap-3";

  return (
    <>
      <div className="panel panel-pad">
        <div className="flex items-center justify-between gap-4">
          <div className="text-l4-sm font-bold tracking-[0.18em] text-text-muted">现场照片</div>
          <div className="font-mono text-l4-sm text-text-muted">{photoItems.length} 张</div>
        </div>

        <div className={gridClass}>
          {photoItems.map((photo, index) => (
            <button
              key={`${caseId}-${index}`}
              className="group relative overflow-hidden rounded-2xl border border-dashed border-border-strong bg-black/20 text-left transition duration-200 hover:border-accent hover:bg-accent-soft focus:outline-none focus:ring-2 focus:ring-accent"
              onClick={() => setActiveIndex(index)}
              type="button"
            >
              {photos[index] ? (
                <PhotoImage
                  src={getPhotoSrc(photo)}
                  alt={`${title} ${index + 1}`}
                  className="h-full w-full object-cover"
                  eager={printMode}
                />
              ) : (
                <div className="grid h-full place-items-center p-4 text-center">
                  <div>
                    <div className="font-mono text-l3-hero font-bold text-accent/70">0{index + 1}</div>
                    <div className="mt-2 text-l4 font-bold text-text-muted">{photo}</div>
                    <div className="mt-2 text-l4-sm text-text-muted/75">点击放大</div>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent p-3 text-l4-xs font-bold tracking-[0.14em] text-text-secondary opacity-0 transition group-hover:opacity-100">
                查看大图
              </div>
            </button>
          ))}
        </div>
      </div>

      {modal}
    </>
  );
}
