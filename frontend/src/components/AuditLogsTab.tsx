import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { AuditLog, AuditAction } from "../types";
import { FileText, Lock, Loader2, Sparkles, ChevronDown, ChevronRight } from "lucide-react";

export const AuditLogsTab: React.FC = () => {
  const { hasFeature, tenant } = useAuth();
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const isAuditEnabled = hasFeature("AUDIT_LOGS");

  const { data: logsData, isLoading } = useQuery<{
    data: AuditLog[];
    total: number;
  }>({
    queryKey: ["tenant-audit-logs"],
    queryFn: async () => {
      const res = await api.get("/api/audit-logs?limit=50");
      return res.data;
    },
    enabled: isAuditEnabled,
  });

  if (!isAuditEnabled) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-8 text-center max-w-xl mx-auto my-12">
        <div className="w-12 h-12 rounded-full bg-indigo-950/80 border border-indigo-800/80 flex items-center justify-center mx-auto text-indigo-400 mb-4">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white">Audit Logs — Pro Feature</h3>
        <p className="text-xs text-slate-400 mt-2 leading-relaxed">
          Your organization is currently on the{" "}
          <strong className="text-slate-200">{tenant?.plan?.name || "Basic"}</strong> plan tier.
          Immutable audit trails with complete entity change histories are an enterprise compliance capability.
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-950/50 border border-indigo-800/50 text-[11px] text-indigo-300">
          <Lock className="w-3 h-3" />
          <span>Switch to Super Admin to enable AUDIT_LOGS in the Feature Matrix</span>
        </div>
      </div>
    );
  }

  const logs = logsData?.data || [];

  const getActionBadge = (action: AuditAction) => {
    switch (action) {
      case "CREATE":
        return "bg-emerald-950/80 text-emerald-400 border-emerald-800/80";
      case "UPDATE":
        return "bg-amber-950/80 text-amber-400 border-amber-800/80";
      case "DELETE":
        return "bg-rose-950/80 text-rose-400 border-rose-800/80";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-white">Compliance &amp; Audit Logs</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Immutable ledger of member actions and state mutations within this tenant database
        </p>
      </div>

      {isLoading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Loading audit trails...
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-12 text-center bg-slate-900/30">
          <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-300">No audit events recorded yet</p>
          <p className="text-xs text-slate-500 mt-1">Actions performed on projects and tasks will appear here.</p>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/50 border-b border-slate-800 text-slate-300">
                <th className="py-3 px-5 font-semibold w-8"></th>
                <th className="py-3 px-5 font-semibold">Action</th>
                <th className="py-3 px-5 font-semibold">Entity</th>
                <th className="py-3 px-5 font-semibold">Performed By</th>
                <th className="py-3 px-5 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {logs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <React.Fragment key={log.id}>
                    <tr
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      className="hover:bg-slate-800/40 transition cursor-pointer select-none"
                    >
                      <td className="py-3 px-4 text-slate-500">
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </td>
                      <td className="py-3 px-5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getActionBadge(
                            log.action
                          )}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-slate-200 font-sans">
                        <span className="font-medium">{log.entityType}</span>
                        <span className="text-[10px] text-slate-500 ml-2 font-mono">
                          {log.entityId.slice(0, 8)}...
                        </span>
                      </td>
                      <td className="py-3 px-5 text-slate-300 font-sans">
                        {log.member?.displayName || "System"}
                      </td>
                      <td className="py-3 px-5 text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>

                    {isExpanded && log.changes && (
                      <tr className="bg-slate-950/70">
                        <td colSpan={5} className="py-3 px-8 text-xs font-mono">
                          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                            Recorded Changes Payload:
                          </div>
                          <pre className="p-3 bg-slate-900 border border-slate-800 rounded text-slate-300 overflow-x-auto text-[11px]">
                            {JSON.stringify(log.changes, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
