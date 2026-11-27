import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Project } from "../types";
import { FolderGit2, Plus, Archive, Loader2, Lock } from "lucide-react";

export const ProjectsTab: React.FC = () => {
  const { hasFeature } = useAuth();
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isFeatureEnabled = hasFeature("PROJECTS");

  const { data: projectsData, isLoading } = useQuery<{
    data: Project[];
    total: number;
  }>({
    queryKey: ["tenant-projects"],
    queryFn: async () => {
      const res = await api.get("/api/projects?limit=50");
      return res.data;
    },
    enabled: isFeatureEnabled,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: { name: string; description?: string }) => {
      const res = await api.post("/api/projects", payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-projects"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-analytics"] });
      setShowCreateModal(false);
      setName("");
      setDescription("");
      setError(null);
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to create project"
      );
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (projectId: string) => {
      const res = await api.delete(`/api/projects/${projectId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-projects"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-analytics"] });
    },
  });

  if (!isFeatureEnabled) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-8 text-center max-w-xl mx-auto my-12">
        <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400 mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white">Projects Module Disabled</h3>
        <p className="text-xs text-slate-400 mt-2">
          The Projects feature is disabled on your tenant's current plan tier. Ask your Super Admin to enable it in the Feature Toggle Matrix.
        </p>
      </div>
    );
  }

  const projects = projectsData?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Tenant Projects</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Isolated tenant database projects with task counters and audit tracking
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-md transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-12 text-center bg-slate-900/30">
          <FolderGit2 className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-300">No projects created yet</p>
          <p className="text-xs text-slate-500 mt-1">Get started by creating your first tenant project.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <div
              key={project.id}
              className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col justify-between hover:border-slate-700 transition"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-sm text-slate-100">{project.name}</h3>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                      project.status === "ACTIVE"
                        ? "bg-emerald-950 text-emerald-400 border border-emerald-800/80"
                        : "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}
                  >
                    {project.status}
                  </span>
                </div>
                {project.description && (
                  <p className="text-xs text-slate-400 mt-2 line-clamp-2">{project.description}</p>
                )}
              </div>

              <div className="mt-5 pt-3.5 border-t border-slate-800/70 flex items-center justify-between text-xs text-slate-500">
                <span>{project._count?.tasks ?? 0} tasks</span>
                {project.status === "ACTIVE" && (
                  <button
                    onClick={() => archiveMutation.mutate(project.id)}
                    disabled={archiveMutation.isPending}
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 transition cursor-pointer"
                    title="Archive project"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Archive</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 text-slate-100">
            <h3 className="text-base font-semibold text-white">Create New Project</h3>
            <p className="text-xs text-slate-400 mt-1">Add a project to this tenant's isolated database.</p>

            {error && (
              <div className="mt-3 p-2.5 rounded bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
                {error}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate({ name, description });
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300">Project Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Engineering Core"
                  className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Description (Optional)</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Primary roadmap tracking..."
                  className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-slate-800 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-md disabled:opacity-50"
                >
                  {createMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create Project</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
