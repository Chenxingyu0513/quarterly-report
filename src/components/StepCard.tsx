"use client";

import { ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  SpinnerGap,
  WarningCircle,
} from "@phosphor-icons/react";

export interface StepStatus {
  id: string;
  title: string;
  description: string;
  status: "pending" | "running" | "success" | "error" | "needs_redo";
  error?: string;
  details?: string;
  buttonText: string;
  doneButtonText: string;
  blockedReason?: string;
}

// ── Status Badge ──────────────────────────────────────────

function StatusBadge({ status, blocked }: { status: StepStatus["status"]; blocked?: boolean }) {
  if (status === "success") {
    return (
      <span className="workflow-status is-success">
        <Check size={12} weight="bold" /> 已完成
      </span>
    );
  }
  if (status === "running") {
    return (
      <span className="workflow-status is-running">
        <SpinnerGap size={12} className="animate-spin" /> 执行中
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="workflow-status is-error">
        <WarningCircle size={12} weight="fill" /> 失败
      </span>
    );
  }
  if (status === "needs_redo") {
    return (
      <span className="workflow-status is-needs-redo">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s1-7 7-7c4 0 6.5 3.5 8 5"/><path d="M1 4v5h5"/><path d="M23 12s-1 7-7 7c-4 0-6.5-3.5-8-5"/><path d="M23 20v-5h-5"/></svg> 需重做
      </span>
    );
  }
  if (blocked) {
    return <span className="workflow-status is-blocked">待前置</span>;
  }
  return (
    <span className="workflow-status is-ready">
      可执行
    </span>
  );
}

// ── Step Card ─────────────────────────────────────────────

export function StepCard({
  step,
  index,
  total,
  onExecute,
  expanded,
  onToggle,
  children,
}: {
  step: StepStatus;
  index: number;
  total: number;
  onExecute: () => void;
  expanded?: boolean;
  onToggle?: () => void;
  children?: ReactNode;
}) {
  const isDone = step.status === "success";
  const isRunning = step.status === "running";
  const isError = step.status === "error";
  const isLast = index === total - 1;
  const hasChildren = !!children;
  const isBlocked = !!step.blockedReason;
  const isActive = !isDone && !isError && !isRunning && !isBlocked;

  return (
    <div className="relative" id={`workflow-step-${step.id}`}>
      <div
        className={`ws-step-card border-l-2 ${
          isDone ? "is-done border-emerald-500/40" : isActive ? "is-active border-accent/50" : isError ? "is-error border-danger/40" : "border-accent/30"
        }`}
      >
        <div
          className={`ws-step-num ${
            isDone ? "is-done" : isActive ? "is-active" : isError ? "is-error" : ""
          }`}
        >
          {isDone ? "✓" : index + 1}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className="text-l3-sm font-bold text-text-primary">{step.title}</span>
            <StatusBadge status={step.status} blocked={isBlocked} />
          </div>
          <div className="mt-0.5 text-l4-sm leading-relaxed text-text-secondary">
            {step.description}
          </div>

          {/* Result summary — shown for all states */}
          {step.details && (
            <div className={`mt-2.5 rounded-lg px-3.5 py-3 text-l4-sm font-medium leading-relaxed ${
              isDone
                ? "bg-emerald-500/15 text-emerald-300/90 ring-1 ring-emerald-500/20"
                : isError
                  ? "bg-danger/10 text-danger/90 ring-1 ring-danger/15"
                  : "bg-white/[0.04] text-text-secondary ring-1 ring-white/[0.05]"
            }`}>
              {isDone && <span className="mr-1.5">✓</span>}
              {step.details}
            </div>
          )}
          {step.error && !step.details && (
            <div className="mt-2.5 rounded-lg bg-danger/10 px-3.5 py-3 text-l4-sm font-medium text-danger/90 ring-1 ring-danger/15">
              <span className="mr-1.5">✗</span>{step.error}
            </div>
          )}
          {isBlocked && (step.status === "pending" || step.status === "needs_redo") && (
            <div className="mt-2 rounded-md bg-amber-500/10 px-3 py-2 text-l4-xs text-amber-300/80 ring-1 ring-amber-500/15">
              {"⚠"} {step.blockedReason}
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-2">
          {hasChildren && onToggle && (
            <button
              onClick={onToggle}
              disabled={isBlocked}
              className={`rounded-lg px-4 py-2 text-l4 font-bold transition-all ${
                expanded
                  ? "border border-accent/30 text-accent-strong bg-accent-soft"
                  : "bg-accent text-bg-primary hover:bg-accent-strong hover:shadow-[0_0_16px_rgba(201,169,110,0.25)]"
              } disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-white/[0.04] disabled:text-text-muted disabled:shadow-none`}
              type="button"
            >
              {expanded ? "收起" : isDone ? step.doneButtonText : step.buttonText}
            </button>
          )}
          {!hasChildren && (
            <>
              <button
                onClick={onExecute}
                disabled={isRunning || isBlocked}
                className={`rounded-lg px-4 py-2 text-l4 font-bold transition-all disabled:opacity-50 ${
                  isDone
                    ? "border border-border-subtle text-text-muted hover:border-border-strong hover:text-text-secondary"
                    : "bg-accent text-bg-primary hover:bg-accent-strong hover:shadow-[0_0_16px_rgba(201,169,110,0.25)]"
                }`}
                type="button"
              >
              {isRunning ? "执行中..." : isError ? "重试" : isDone ? step.doneButtonText : step.buttonText}
              {!isRunning && !isDone && <ArrowUpRight size={15} weight="bold" className="ml-1.5 inline" />}
            </button>
            </>
          )}
        </div>
      </div>

      {/* Inline expandable content */}
      {expanded && children && (
        <div className="mt-2 ml-[3.5rem]">{children}</div>
      )}

      {!isLast && (
        <div className={`ws-step-connector ${isDone ? "is-done" : ""}`} />
      )}
    </div>
  );
}
