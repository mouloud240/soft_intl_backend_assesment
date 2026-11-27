import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Task, Project, TaskStatus, Priority } from "../types";
import { CheckSquare2, Plus, Trash2, Loader2, Lock, AlertCircle } from "lucide-react";

export const TasksTab: React.FC = () => {
  const { hasFeature } = useAuth();
  const queryClient = useQueryClient();

  const isTasksEnabled = hasFeature("TASKS");

  // Fetch projects to select parent
  const { data: projectsData } = useQuery<{ data: Project[] }>({
    queryKey: ["tenant-projects"],
    queryFn: async () => {
      const res = await api.get("/api/projects?limit=50");
      return res.data;
    },
    enabled: isTasksEnabled,
  });

  const projects = projectsData?.data || [];
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  // Sync selected project id when projects load
  const activeProjectId = selectedProjectId || (projects.length > 0 ? projects[0].id : "");

  // Fetch tasks for current project
  const { data: tasksData, isLoading: loadingTasks } = useQuery<{ data: Task[] }>({
    queryKey: ["tenant-tasks", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return { data: [] };
      const res = await api.get(`/api/projects/${activeProjectId}/tasks`);
      return res.data;
    },
    enabled: isTasksEnabled && !!activeProjectId,
  });

  // Create Task Form State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [error, setError] = useState<string | null>(null);

  const createTaskMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      description?: string;
      status: TaskStatus;
      priority: Priority;
    }) => {
      const res = await api.post(`/api/projects/${activeProjectId}/tasks`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-tasks", activeProjectId] });
      queryClient.invalidateQueries({ queryKey: ["tenant-projects"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-analytics"] });
      setShowCreateModal(false);
      setTitle("");
      setDescription("");
      setError(null);
    },
    onError: (err: any) => {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to create task"
      );
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ taskId, newStatus }: { taskId: string; newStatus: TaskStatus }) => {
      const res = await api.patch(`/api/projects/${activeProjectId}/tasks/${taskId}`, {
        status: newStatus,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-tasks", activeProjectId] });
      queryClient.invalidateQueries({ queryKey: ["tenant-audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-analytics"] });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await api.delete(`/api/projects/${activeProjectId}/tasks/${taskId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-tasks", activeProjectId] });
      queryClient.invalidateQueries({ queryKey: ["tenant-projects"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["tenant-analytics"] });
    },
  });

  if (!isTasksEnabled) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-8 text-center max-w-xl mx-auto my-12">
        <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400 mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white">Tasks Module Disabled</h3>
        <p className="text-xs text-slate-400 mt-2">
          The Tasks feature is disabled on your current plan. Contact your Super Admin to toggle it on in the Plan Feature Matrix.
        </p>
      </div>
    );
  }

  const tasks = tasksData?.data || [];

  return (
    <div className="space-y-6">
      {/* Top Bar with Project Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Project Tasks</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Nested task management with real-time status transitions and assignee tracking
          </p>
        </div>

        <div className="flex items-center gap-3">
          {projects.length > 0 && (
            <select
              value={activeProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-md text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => setShowCreateModal(true)}
            disabled={!activeProjectId}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium rounded-md transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {!activeProjectId ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-12 text-center bg-slate-900/30">
          <AlertCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-300">No projects available</p>
          <p className="text-xs text-slate-500 mt-1">Please create a project first before creating tasks.</p>
        </div>
      ) : loadingTasks ? (
        <div className="py-16 flex items-center justify-center text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Loading tasks...
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 p-12 text-center bg-slate-900/30">
          <CheckSquare2 className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-300">No tasks in this project</p>
          <p className="text-xs text-slate-500 mt-1">Click "New Task" to create one.</p>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/50 border-b border-slate-800 text-slate-300">
                <th className="py-3 px-5 font-semibold">Task</th>
                <th className="py-3 px-5 font-semibold">Priority</th>
                <th className="py-3 px-5 font-semibold">Status</th>
                <th className="py-3 px-5 font-semibold">Assignee</th>
                <th className="py-3 px-5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {tasks.map((task) => (
                <tr key={task.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3.5 px-5">
                    <div className="font-medium text-slate-100">{task.title}</div>
                    {task.description && (
                      <div className="text-xs text-slate-400 mt-0.5">{task.description}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        task.priority === "HIGH"
                          ? "bg-rose-950 text-rose-300 border border-rose-800"
                          : task.priority === "MEDIUM"
                          ? "bg-amber-950 text-amber-300 border border-amber-800"
                          : "bg-slate-800 text-slate-400 border border-slate-700"
                      }`}
                    >
                      {task.priority}
                    </span>
                  </td>
                  <td className="py-3.5 px-5">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        updateStatusMutation.mutate({
                          taskId: task.id,
                          newStatus: e.target.value as TaskStatus,
                        })
                      }
                      className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-[11px] text-slate-200 focus:outline-none"
                    >
                      <option value="TODO">TODO</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="DONE">DONE</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-5 text-slate-400">
                    {task.assignee?.displayName || "Unassigned"}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      onClick={() => deleteTaskMutation.mutate(task.id)}
                      disabled={deleteTaskMutation.isPending}
                      className="p-1 text-slate-500 hover:text-rose-400 transition"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 text-slate-100">
            <h3 className="text-base font-semibold text-white">Add Task</h3>
            <p className="text-xs text-slate-400 mt-1">Create a task in this project.</p>

            {error && (
              <div className="mt-3 p-2.5 rounded bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
                {error}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createTaskMutation.mutate({ title, description, status, priority });
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300">Task Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Deploy database indexes"
                  className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Details and criteria..."
                  className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none"
                  >
                    <option value="TODO">TODO</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="DONE">DONE</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </div>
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
                  disabled={createTaskMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-md disabled:opacity-50"
                >
                  {createTaskMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Task</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
