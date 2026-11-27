import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ProjectsTab } from "../components/ProjectsTab";
import { TasksTab } from "../components/TasksTab";
import { AuditLogsTab } from "../components/AuditLogsTab";
import { AnalyticsTab } from "../components/AnalyticsTab";
import {
  Building2,
  FolderGit2,
  CheckSquare2,
  FileText,
  BarChart3,
  LogOut,
  Lock,
  Database,
} from "lucide-react";

type WorkspaceTab = "projects" | "tasks" | "audit-logs" | "analytics";

export const TenantWorkspace: React.FC = () => {
  const { user, tenant, hasFeature, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("projects");

  const hasProjects = hasFeature("PROJECTS");
  const hasTasks = hasFeature("TASKS");
  const hasAuditLogs = hasFeature("AUDIT_LOGS");
  const hasAnalytics = hasFeature("ANALYTICS");

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    enabled: boolean;
  }> = [
    {
      id: "projects",
      label: "Projects",
      icon: <FolderGit2 className="w-4 h-4" />,
      enabled: hasProjects,
    },
    {
      id: "tasks",
      label: "Tasks",
      icon: <CheckSquare2 className="w-4 h-4" />,
      enabled: hasTasks,
    },
    {
      id: "audit-logs",
      label: "Audit Logs",
      icon: <FileText className="w-4 h-4" />,
      enabled: hasAuditLogs,
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: <BarChart3 className="w-4 h-4" />,
      enabled: hasAnalytics,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-30 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="h-9 w-9 rounded-md bg-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-inner">
            <Building2 className="w-5 h-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white">{tenant?.name || "Tenant Workspace"}</span>
              <span className="px-1.5 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                {tenant?.plan?.name || "Basic"} Plan
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span>{user?.firstName} {user?.lastName} ({user?.email})</span>
              <span>•</span>
              <span className="text-[10px] font-mono uppercase text-slate-500">{user?.role}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-400 font-mono">
            <Database className="w-3.5 h-3.5 text-slate-500" />
            <span className="truncate max-w-[140px]">{tenant?.slug} DB</span>
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-md border border-slate-700/60 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Workspace Navigation Bar */}
      <nav className="border-b border-slate-800/80 bg-slate-900/50 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3 px-3.5 text-xs font-medium border-b-2 transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "border-indigo-500 text-indigo-300 bg-slate-800/40"
                    : "border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {!tab.enabled && (
                  <span className="flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-400 font-mono">
                    <Lock className="w-2.5 h-2.5 text-amber-400" />
                    <span>Locked</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Tab Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
        {activeTab === "projects" && <ProjectsTab />}
        {activeTab === "tasks" && <TasksTab />}
        {activeTab === "audit-logs" && <AuditLogsTab />}
        {activeTab === "analytics" && <AnalyticsTab />}
      </main>
    </div>
  );
};
