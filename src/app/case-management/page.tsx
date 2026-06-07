import CaseSelectionPanel from "@/components/CaseSelectionPanel";
import WorkstationNav from "@/components/WorkstationNav";

export default function CaseManagementPage() {
  return (
    <main className="workstation-shell">
      <WorkstationNav current="cases" />
      <div className="workstation-content">
        <div className="section-kicker">案例库</div>
        <h1 className="mt-2 text-3xl font-bold text-text-primary">案例管理</h1>
        <p className="mb-7 mt-2 text-text-secondary">查看当前期次案例，并维护纳入、重点与典型状态。</p>
        <CaseSelectionPanel />
      </div>
    </main>
  );
}
