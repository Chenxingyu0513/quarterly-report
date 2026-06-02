"use client";

import { Children, ReactNode, useCallback, useEffect, useState } from "react";

interface PresentationProps {
  children: ReactNode;
  navOffset?: boolean;
}

export default function Presentation({ children, navOffset }: PresentationProps) {
  const slides = Children.toArray(children).filter(Boolean);
  const [currentSlide, setCurrentSlide] = useState(0);
  const totalSlides = slides.length;

  const goToSlide = useCallback(
    (index: number) => {
      if (index >= 0 && index < totalSlides) {
        setCurrentSlide(index);
      }
    },
    [totalSlides],
  );

  const nextSlide = useCallback(() => goToSlide(currentSlide + 1), [currentSlide, goToSlide]);
  const prevSlide = useCallback(() => goToSlide(currentSlide - 1), [currentSlide, goToSlide]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === " " || event.key === "Enter" || event.key === "PageDown") {
        event.preventDefault();
        nextSlide();
      }

      if (event.key === "ArrowLeft" || event.key === "Backspace" || event.key === "PageUp") {
        event.preventDefault();
        prevSlide();
      }

      if (event.key === "Home") {
        event.preventDefault();
        goToSlide(0);
      }

      if (event.key === "End") {
        event.preventDefault();
        goToSlide(totalSlides - 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToSlide, nextSlide, prevSlide, totalSlides]);

  return (
    <main className={`presentation${navOffset ? " has-nav-offset" : ""}`} aria-label="季度抄收质量汇报演示稿">
      {slides.map((child, index) => (
        <section
          key={index}
          className={`slide ${index === currentSlide ? "active" : ""} ${index < currentSlide ? "prev" : ""}`}
          aria-hidden={index !== currentSlide}
        >
          {index === currentSlide ? child : null}
        </section>
      ))}

      <nav className="nav-controls" aria-label="演示稿翻页控制">
        <button className="nav-btn" onClick={prevSlide} disabled={currentSlide === 0} aria-label="上一页" type="button">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <div className="slide-indicators" aria-label="页码快速跳转">
          {Array.from({ length: totalSlides }).map((_, index) => (
            <button
              key={index}
              className={`slide-dot ${index === currentSlide ? "active" : ""}`}
              onClick={() => goToSlide(index)}
              aria-label={`跳转到第 ${index + 1} 页`}
              type="button"
            />
          ))}
        </div>

        <div className="slide-counter">
          {currentSlide + 1} / {totalSlides}
        </div>

        <button
          className="nav-btn"
          onClick={nextSlide}
          disabled={currentSlide === totalSlides - 1}
          aria-label="下一页"
          type="button"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </nav>
    </main>
  );
}
