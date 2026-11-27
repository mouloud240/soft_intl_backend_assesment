import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { AnalyticsOverview } from "../types";
import { BarChart3, Lock, Loader2, Sparkles, FolderGit2, CheckSquare2, Users } from "lucide-react";

export const AnalyticsTab: React.FC = () => {
  const { hasFeature, tenant } = useAuth();
  const isAnalyticsEnabled = hasFeature("ANALYTICS");

  const { data: analyticsData, isLoading } = useQuery<{
    data: AnalyticsOverview;
  }>({
    queryKey: ["tenant-analytics"],
    queryFn: async () => {
      const res = await api.get("/api/analytics/overview");
      return res.data;
    },
    enabled: isAnalyticsEnabled,
  });

  if (!isAnalyticsEnabled) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-8 text-center max-w-xl mx-auto my-12">
        <div className="w-12 h-12 rounded-full bg-emerald-950/80 border border-emerald-800/80 flex items-center justify-center mx-auto text-emerald-400 mb-4">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white">Analytics Overview — Pro Feature</h3>
        <p className="text-xs text-slate-400 mt-2 leading-relaxed">
          Your organization is currently on the{" "}
          <strong className="text-slate-200">{tenant?.plan?.name || "Basic"}</strong> plan tier.
          Real-time metrics and task velocity aggregations are enabled for Pro subscriptions.
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/50 border border-emerald-800/50 text-[11px] text-emerald-300">
          <Lock className="w-3 h-3" />
          <span>Switch to Super Admin to enable ANALYTICS in the Feature Matrix</span>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="py-16 flex items-center justify-center text-slate-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Aggregating tenant metrics...
      </div>
    );
  }

  const overview = analyticsData?.data || {
    totalProjects: 0,
    totalTasks: 0,
    totalMembers: 0,
    tasksByStatus: [],
    tasksByPriority: [],
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-white">Tenant Analytics Overview</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Real-time aggregations computed directly within this tenant's isolated database
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-md bg-indigo-950/80 border border-indigo-800 flex items-center justify-center text-indigo-400">
            <FolderGit2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-white">{overview.totalProjects}</div>
            <div className="text-xs text-slate-400">Total Projects</div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-md bg-sky-950/80 border border-sky-800 flex items-center justify-center text-sky-400">
            <CheckSquare2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-white">{overview.totalTasks}</div>
            <div className="text-xs text-slate-400">Total Tasks</div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-md bg-emerald-950/80 border border-emerald-800 flex items-center justify-center text-emerald-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-white">{overview.totalMembers}</div>
            <div className="text-xs text-slate-400">Active Members</div>
          </div>
        </div>
      </div>

      {/* Distribution Breakdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* Status Distribution */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-slate-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Tasks by Status
            </h3>
          </div>

          <div className="space-y-3">
            {overview.tasksByStatus.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No task data recorded</p>
            ) : (
              overview.tasksByStatus.map((item) => {
                const pct = overview.totalTasks
                  ? Math.round((item.count / overview.totalTasks) * 100)
                  : 0;
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-300">{item.status}</span>
                      <span className="text-slate-400">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                      <div
                        className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Priority Distribution */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-slate-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Tasks by Priority
            </h3>
          </div>

          <div className="space-y-3">
            {overview.tasksByPriority.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No task data recorded</p>
            ) : (
              overview.tasksByPriority.map((item) => {
                const pct = overview.totalTasks
                  ? Math.round((item.count / overview.totalTasks) * 100)
                  : 0;
                return (
                  <div key={item.priority} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-300">{item.priority}</span>
                      <span className="text-slate-400">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                      <div
                        className={`h-2 rounded-full transition-all duration-300 ${
                          item.priority === "HIGH"
                            ? "bg-rose-500"
                            : item.priority === "MEDIUM"
                            ? "bg-amber-500"
                            : "bg-slate-400"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
