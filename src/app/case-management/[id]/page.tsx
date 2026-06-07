"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, User, Tag, MapPin, WaveTriangle, FileText, Plus } from "@phosphor-icons/react";

interface CasePhoto {
  id: string;
  url: string | null;
  localPath: string | null;
  isSnapshot: boolean;
  sortOrder: number;
}

interface CaseEvent {
  id: string;
  eventType: string;
  content: string;
  operator: string | null;
  createdAt: string;
}

interface CaseDetail {
  id: string;
  customerName: string;
  customerNo: string | null;
  area: string | null;
  installationAddress: string | null;
  problemType: string;
  description: string | null;
  handlingStatus: string | null;
  reviewDate: string | null;
  reportChapter: string | null;
  waterVolume: number | null;
  waterVolumeStatus: string | null;
  photos: CasePhoto[];
  events: CaseEvent[];
}

const EVENT_TYPE_LABEL: Record<string, { label: string; color: string }> = {
  review: { label: "复核", color: "bg-sky-500/20 text-sky-300" },
  handling: { label: "处理", color: "bg-amber-500/20 text-amber-300" },
  collaboration: { label: "协同", color: "bg-purple-500/20 text-purple-300" },
  close: { label: "关闭", color: "bg-gray-500/20 text-gray-300" },
  merge: { label: "合并", color: "bg-teal-500/20 text-teal-300" },
  split: { label: "拆分", color: "bg-orange-500/20 text-orange-300" },
  note: { label: "备注", color: "bg-blue-500/20 text-blue-300" },
};

const WATER_STATUS_LABEL: Record<string, string> = {
  quantified: "已量化",
  unquantified: "暂无法量化",
  not_applicable: "不涉及水量",
};

export default function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [caseData, setCaseData] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newEventContent, setNewEventContent] = useState("");
  const [newEventType, setNewEventType] = useState("note");
  const [handleStatus, setHandleStatus] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/workstation/cases/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setCaseData(data.case);
        setHandleStatus(data.case.handlingStatus || "");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function addEvent() {
    if (!newEventContent.trim()) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/workstation/cases/${id}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType: newEventType, content: newEventContent.trim() }),
      });
      if (!r.ok) throw new Error("添加事件失败");
      const data = await r.json();
      setCaseData((prev) =>
        prev ? { ...prev, events: [data.event, ...prev.events] } : prev,
      );
      setNewEventContent("");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "添加事件失败");
    } finally {
      setSaving(false);
    }
  }

  async function saveHandlingStatus() {
    if (!caseData || handleStatus === caseData.handlingStatus) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/workstation/cases/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handlingStatus: handleStatus }),
      });
      if (!r.ok) throw new Error("保存处理状态失败");
      const data = await r.json();
      setCaseData(data.case);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1014] flex items-center justify-center">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <div className="min-h-screen bg-[#0f1014] flex items-center justify-center">
        <div className="text-red-400">{error || "案例不存在"}</div>
      </div>
    );
  }

  const photoUrls = caseData.photos
    .filter((p) => p.url || p.localPath)
    .map((p) => p.url || p.localPath || "");

  return (
    <div className="min-h-screen bg-[#0f1014] text-gray-200">
      {/* Header */}
      <div className="border-b border-white/5 bg-[#0f1014]/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link
            href="/case-management"
            className="p-2 hover:bg-white/5 rounded-lg transition-colors"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="flex-1">
            <h1 className="text-lg font-semibold text-white">{caseData.customerName}</h1>
            <p className="text-sm text-gray-500">{caseData.customerNo || "无编号"}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
            caseData.reportChapter === "KeyCaseReview"
              ? "bg-rose-500/20 text-rose-300"
              : caseData.reportChapter === "TypicalCaseReview"
              ? "bg-amber-500/20 text-amber-300"
              : "bg-gray-500/20 text-gray-400"
          }`}>
            {caseData.reportChapter === "KeyCaseReview" ? "重点案例" :
             caseData.reportChapter === "TypicalCaseReview" ? "典型案例" : "未分类"}
          </span>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Case info + Photos */}
        <div className="lg:col-span-2 space-y-6">
          {/* Case Info Card */}
          <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">基本信息</h2>
            <div className="grid grid-cols-2 gap-4">
              <InfoField icon={<Tag size={14} />} label="问题类型" value={caseData.problemType} />
              <InfoField icon={<MapPin size={14} />} label="客服区" value={caseData.area || "-"} />
              <InfoField icon={<MapPin size={14} />} label="装表位置" value={caseData.installationAddress || "-"} />
              <InfoField icon={<WaveTriangle size={14} />} label="水量状态" value={WATER_STATUS_LABEL[caseData.waterVolumeStatus || ""] || "-"} />
              {caseData.waterVolume !== null && (
                <InfoField icon={<FileText size={14} />} label="涉及水量" value={`${caseData.waterVolume} 吨`} />
              )}
              {caseData.reviewDate && (
                <InfoField icon={<Clock size={14} />} label="复核日期" value={new Date(caseData.reviewDate).toLocaleDateString("zh-CN")} />
              )}
            </div>
          </div>

          {/* Description */}
          {caseData.description && (
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">问题描述</h2>
              <p className="text-sm text-gray-300 leading-relaxed">{caseData.description}</p>
            </div>
          )}

          {/* Handling Status Editor */}
          <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">处理状态</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={handleStatus}
                onChange={(e) => setHandleStatus(e.target.value)}
                placeholder="输入处理状态或现场结论..."
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-teal-500/50"
              />
              <button
                onClick={saveHandlingStatus}
                disabled={saving || handleStatus === (caseData.handlingStatus || "")}
                className="px-4 py-2 bg-teal-500/20 text-teal-300 text-sm rounded-lg hover:bg-teal-500/30 disabled:opacity-30 transition-colors"
              >
                {saving ? "保存中..." : "保存"}
              </button>
            </div>
          </div>

          {/* Photos */}
          {photoUrls.length > 0 && (
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">
                照片证据（{photoUrls.length}）
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photoUrls.map((url, i) => (
                  <a
                    key={i}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="aspect-[4/3] bg-white/5 rounded-lg overflow-hidden border border-white/5 hover:border-teal-500/30 transition-colors"
                  >
                    {/* 飞书证据图地址运行时动态变化，保留原始尺寸与加载方式。 */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`证据照片 ${i + 1}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Timeline */}
        <div className="space-y-6">
          {/* Timeline */}
          <div className="bg-white/[0.03] border border-white/10 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">时间线</h2>

            {/* Add Event */}
            <div className="space-y-2">
              <div className="flex gap-2">
                <select
                  value={newEventType}
                  onChange={(e) => setNewEventType(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-lg px-2 py-2 text-xs text-gray-300 focus:outline-none focus:border-teal-500/50"
                >
                  {Object.entries(EVENT_TYPE_LABEL).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
                <button
                  onClick={addEvent}
                  disabled={saving || !newEventContent.trim()}
                  className="p-2 bg-teal-500/20 text-teal-300 rounded-lg hover:bg-teal-500/30 disabled:opacity-30 transition-colors"
                >
                  <Plus size={16} />
                </button>
              </div>
              <textarea
                value={newEventContent}
                onChange={(e) => setNewEventContent(e.target.value)}
                placeholder="添加时间线事件..."
                rows={2}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-teal-500/50 resize-none"
              />
            </div>

            {/* Event List */}
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {caseData.events.length === 0 && (
                <p className="text-sm text-gray-600 text-center py-8">暂无事件记录</p>
              )}
              {caseData.events.map((event) => (
                <div key={event.id} className="border-l-2 border-white/10 pl-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${EVENT_TYPE_LABEL[event.eventType]?.color || "bg-gray-500/20 text-gray-300"}`}>
                      {EVENT_TYPE_LABEL[event.eventType]?.label || event.eventType}
                    </span>
                    <span className="text-xs text-gray-600">
                      {new Date(event.createdAt).toLocaleString("zh-CN")}
                    </span>
                    {event.operator && (
                      <span className="text-xs text-gray-600 flex items-center gap-1">
                        <User size={10} /> {event.operator}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-300">{event.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoField({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs text-gray-500">
        {icon}
        <span>{label}</span>
      </div>
      <p className="text-sm text-gray-200">{value}</p>
    </div>
  );
}
