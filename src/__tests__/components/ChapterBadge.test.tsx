import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ChapterBadge from "@/components/ChapterBadge";

describe("ChapterBadge", () => {
  it("renders the chapter number and title", () => {
    render(<ChapterBadge number="01" title="案例概况" />);
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("案例概况")).toBeInTheDocument();
  });

  it("renders the separator slash", () => {
    render(<ChapterBadge number="02" title="质控分析" />);
    expect(screen.getByText("/")).toBeInTheDocument();
  });

  it("renders with different props", () => {
    render(<ChapterBadge number="05" title="共性问题" />);
    expect(screen.getByText("05")).toBeInTheDocument();
    expect(screen.getByText("共性问题")).toBeInTheDocument();
  });
});
