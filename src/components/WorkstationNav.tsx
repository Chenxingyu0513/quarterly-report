"use client";

import Link from "next/link";
import {
  Archive,
  BookOpenText,
  ChartLineUp,
  FolderOpen,
  GearSix,
  House,
  ShieldCheck,
} from "@phosphor-icons/react";
import {
  workstationNavigation,
  type WorkstationNavigationId,
} from "@/lib/workstation-navigation";

const icons = {
  home: House,
  cases: FolderOpen,
  report: ChartLineUp,
  special: ShieldCheck,
  archive: Archive,
  knowledge: BookOpenText,
  settings: GearSix,
};

export default function WorkstationNav({ current }: { current: WorkstationNavigationId }) {
  return (
    <nav className="workstation-nav" aria-label="工作台导航">
      <div className="workstation-nav-inner">
        <Link href="/" className="workstation-brand">
          <span className="workstation-brand-mark">QC</span>
          <span className="min-w-0">
            <strong className="block truncate text-sm font-semibold text-white">抄表质控工作台</strong>
            <span className="block truncate text-xs text-white/38">Quarterly operations</span>
          </span>
        </Link>

        <div className="workstation-nav-links">
          {workstationNavigation.map((item) => {
            const Icon = icons[item.id];
            const active = current === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`workstation-nav-link ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} weight={active ? "fill" : "regular"} />
                <span>{item.label}</span>
                {active && <span className="workstation-nav-glow" />}
              </Link>
            );
          })}
        </div>

        <div className="workstation-nav-foot">
          <span className="status-light is-online" />
          <span>本地服务</span>
          <span className="ml-auto font-mono text-white/28">3000</span>
        </div>
      </div>
    </nav>
  );
}
