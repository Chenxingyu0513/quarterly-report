"use client";

const agendaItems = [
  ["01", "本季度工作概览", "案例数量、量化状态和水量情况"],
  ["02", "问题类型分布及水量影响", "问题类型分布与对应水量影响"],
  ["03", "重点案例复盘", "重点问题案例与影响情况"],
  ["04", "典型案例复盘", "补充展示其他典型问题类型"],
  ["05", "共性问题归纳", "案例中反复出现的问题点"],
  ["06", "下一步改进措施", "后续复核和质量提升方向"],
];

export default function AgendaSlide() {
  return (
    <div className="slide-shell">
      <div className="section-kicker">汇报目录</div>
      <h2 className="section-title">本次季度汇报内容</h2>
      <p className="section-subtitle">本次汇报按 6 个章节展开。</p>

      <div className="mt-12 grid grid-cols-2 gap-5 lg:grid-cols-3">
        {agendaItems.map(([num, title, desc], index) => (
          <div key={num} className="panel panel-pad reveal" style={{ animationDelay: `${index * 55}ms` }}>
            <div className="text-5xl font-bold leading-none tracking-[-0.05em] text-accent/45">{num}</div>
            <div className="mt-7 text-l3 text-text-primary">{title}</div>
            <div className="mt-3 text-l4 leading-relaxed text-text-secondary">{desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
