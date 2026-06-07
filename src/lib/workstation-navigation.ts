export const workstationNavigation = [
  { id: "home", label: "工作总览", href: "/" },
  { id: "cases", label: "案例管理", href: "/case-management" },
  { id: "report", label: "汇报生成", href: "/report-workbench" },
  { id: "special", label: "协同资料", href: "/special-work" },
  { id: "archive", label: "汇报归档", href: "/reports" },
  { id: "knowledge", label: "知识库", href: "/knowledge" },
  { id: "settings", label: "设置", href: "/settings" },
] as const;

export type WorkstationNavigationId = (typeof workstationNavigation)[number]["id"];
