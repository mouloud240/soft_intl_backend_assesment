import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Plan, Feature, Tenant } from "../types";
import {
  Shield,
  Layers,
  Building2,
  LogOut,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  Database,
  Users,
  Plus,
  X,
} from "lucide-react";

export const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Create Tenant Modal State
  const [showCreateTenantModal, setShowCreateTenantModal] = useState(false);
  const [tenantName, setTenantName] = useState("");
  const [tenantSlug, setTenantSlug] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [customDbUrl, setCustomDbUrl] = useState("");
  const [showAdvancedDb, setShowAdvancedDb] = useState(false);
  const [createTenantError, setCreateTenantError] = useState<string | null>(null);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTenantName(val);
    const suggested = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setTenantSlug(suggested);
  };

  // 1. Fetch Plans
  const { data: plansData, isLoading: loadingPlans, refetch: refetchPlans } = useQuery<{
    data: Plan[];
  }>({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const res = await api.get("/api/admin/plans");
      return res.data;
    },
  });

  // 2. Fetch Features
  const { data: featuresData, isLoading: loadingFeatures } = useQuery<{
    data: Feature[];
  }>({
    queryKey: ["admin-features"],
    queryFn: async () => {
      const res = await api.get("/api/admin/features");
      return res.data;
    },
  });

  // 3. Fetch Tenants
  const { data: tenantsData, isLoading: loadingTenants, refetch: refetchTenants } = useQuery<{
    data: Tenant[];
  }>({
    queryKey: ["admin-tenants"],
    queryFn: async () => {
      const res = await api.get("/api/admin/tenants?limit=50");
      return res.data;
    },
  });

  // Toggle Plan Feature Mutation
  const toggleFeatureMutation = useMutation({
    mutationFn: async ({
      planId,
      featureId,
      enabled,
    }: {
      planId: string;
      featureId: string;
      enabled: boolean;
    }) => {
      const res = await api.put(`/api/admin/plans/${planId}/features`, {
        features: [{ featureId, enabled }],
      });
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-plans"] });
      queryClient.invalidateQueries({ queryKey: ["admin-tenants"] });
      setSuccessMessage(
        `Feature updated successfully (${variables.enabled ? "Enabled" : "Disabled"}). Changes take effect instantly for all tenants on this plan.`
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    },
  });

  // Create Tenant Mutation
  const createTenantMutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      slug: string;
      planId: string;
      dbUrl?: string;
    }) => {
      const res = await api.post("/api/admin/tenants", payload);
      return res.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-tenants"] });
      setShowCreateTenantModal(false);
      setTenantName("");
      setTenantSlug("");
      setCustomDbUrl("");
      setShowAdvancedDb(false);
      setCreateTenantError(null);
      const createdName = res.data?.name || "Tenant";
      setSuccessMessage(
        `Tenant "${createdName}" provisioned successfully with database target!`
      );
      setTimeout(() => setSuccessMessage(null), 5000);
    },
    onError: (err: any) => {
      setCreateTenantError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to provision tenant"
      );
    },
  });

  const plans = plansData?.data || [];
  const features = featuresData?.data || [];
  const tenants = tenantsData?.data || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white">Super Admin Control Plane</span>
              <span className="px-1.5 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Platform Admin
              </span>
            </div>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              refetchPlans();
              refetchTenants();
            }}
            className="p-2 text-slate-400 hover:text-slate-200 bg-slate-800/80 hover:bg-slate-800 rounded-md border border-slate-700/60 transition"
            title="Refresh Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-md border border-slate-700/60 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {successMessage && (
          <div className="p-3.5 rounded-lg bg-emerald-950/70 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Feature Toggle Matrix */}
        <section className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-400" />
                <h2 className="text-base font-semibold text-white">Plan &amp; Feature Toggle Matrix</h2>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Toggle capabilities per subscription tier. Tenant API access is immediately enforced on next request.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loadingPlans || loadingFeatures ? (
              <div className="py-12 flex items-center justify-center text-slate-400 text-sm">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                Loading matrix...
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-800">
                    <th className="py-3 px-6 font-semibold text-slate-300 w-1/3">Feature Capability</th>
                    {plans.map((plan) => (
                      <th key={plan.id} className="py-3 px-6 font-semibold text-slate-300">
                        <div className="flex items-center gap-2">
                          <span>{plan.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                            {plan.price ? `$${plan.price}/mo` : "Free"}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {features.map((feature) => (
                    <tr key={feature.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-4 px-6">
                        <div className="font-medium text-slate-200">{feature.label}</div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">{feature.key}</div>
                        {feature.description && (
                          <div className="text-xs text-slate-500 mt-0.5">{feature.description}</div>
                        )}
                      </td>

                      {plans.map((plan) => {
                        const pf = plan.features?.find((f) => f.featureId === feature.id);
                        const isEnabled = pf ? pf.enabled : false;
                        const isPending =
                          toggleFeatureMutation.isPending &&
                          toggleFeatureMutation.variables?.planId === plan.id &&
                          toggleFeatureMutation.variables?.featureId === feature.id;

                        return (
                          <td key={plan.id} className="py-4 px-6 align-middle">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                toggleFeatureMutation.mutate({
                                  planId: plan.id,
                                  featureId: feature.id,
                                  enabled: !isEnabled,
                                })
                              }
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${
                                isEnabled
                                  ? "bg-emerald-950/60 text-emerald-300 border-emerald-800/80 hover:bg-emerald-900/60"
                                  : "bg-slate-800/80 text-slate-400 border-slate-700/80 hover:bg-slate-800 hover:text-slate-300"
                              }`}
                            >
                              {isPending ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isEnabled ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-slate-500" />
                              )}
                              <span>{isEnabled ? "Enabled" : "Disabled"}</span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Tenants List */}
        <section className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-sky-400" />
              <div>
                <h2 className="text-base font-semibold text-white">Provisioned Tenants</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Physical database isolation with automatic LRU client connection pooling
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400">Total: {tenants.length} tenants</span>
              <button
                type="button"
                onClick={() => {
                  setShowCreateTenantModal(true);
                  setCreateTenantError(null);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-md shadow-sm transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Tenant</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loadingTenants ? (
              <div className="py-8 flex items-center justify-center text-slate-400 text-sm">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                Loading tenants...
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-800 text-slate-300">
                    <th className="py-3 px-6 font-semibold">Tenant Organization</th>
                    <th className="py-3 px-6 font-semibold">Slug Identifier</th>
                    <th className="py-3 px-6 font-semibold">Active Plan</th>
                    <th className="py-3 px-6 font-semibold">Database Target</th>
                    <th className="py-3 px-6 font-semibold">Users</th>
                    <th className="py-3 px-6 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tenants.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3.5 px-6 font-medium text-slate-200">{t.name}</td>
                      <td className="py-3.5 px-6 font-mono text-slate-400">{t.slug}</td>
                      <td className="py-3.5 px-6">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-950 text-indigo-300 border border-indigo-800">
                          {t.plan?.name || "Basic"}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 font-mono text-[11px] text-slate-400 flex items-center gap-1.5">
                        <Database className="w-3 h-3 text-slate-500" />
                        <span className="truncate max-w-xs">{t.dbUrl}</span>
                      </td>
                      <td className="py-3.5 px-6 text-slate-300">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-500" />
                          <span>{t._count?.users ?? 0}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-6">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Create Tenant Modal */}
        {showCreateTenantModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-lg w-full p-6 text-slate-100 shadow-xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-sky-400" />
                  <h3 className="text-base font-semibold text-white">Provision New Tenant</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateTenantModal(false)}
                  className="text-slate-400 hover:text-slate-200 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-400 mt-2">
                Creates a new tenant workspace with isolated PostgreSQL database storage and runs initial migrations.
              </p>

              {createTenantError && (
                <div className="mt-3 p-3 rounded bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{createTenantError}</span>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const planId = selectedPlanId || plans[0]?.id;
                  if (!planId) {
                    setCreateTenantError("Please select a subscription plan.");
                    return;
                  }
                  createTenantMutation.mutate({
                    name: tenantName.trim(),
                    slug: tenantSlug.trim().toLowerCase(),
                    planId,
                    dbUrl: customDbUrl.trim() || undefined,
                  });
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Organization Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={tenantName}
                    onChange={handleNameChange}
                    placeholder="e.g. Wayne Enterprises"
                    className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Slug Identifier <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    pattern="^[a-z0-9-]+$"
                    title="Lowercase alphanumeric characters and hyphens only"
                    value={tenantSlug}
                    onChange={(e) => setTenantSlug(e.target.value.toLowerCase())}
                    placeholder="e.g. wayne-enterprises"
                    className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Used for URL routing and database naming (lowercase letters, numbers, and hyphens only).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Subscription Plan <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={selectedPlanId || plans[0]?.id || ""}
                    onChange={(e) => setSelectedPlanId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.price ? `($${p.price}/mo)` : "(Free)"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedDb(!showAdvancedDb)}
                    className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 transition"
                  >
                    <span>{showAdvancedDb ? "Hide custom database URL" : "Specify custom database URL (Advanced)"}</span>
                  </button>

                  {showAdvancedDb && (
                    <div className="mt-2.5 p-3 rounded-md bg-slate-950 border border-slate-800 space-y-2">
                      <label className="block text-xs font-medium text-slate-300">
                        Custom PostgreSQL Connection URL
                      </label>
                      <input
                        type="text"
                        value={customDbUrl}
                        onChange={(e) => setCustomDbUrl(e.target.value)}
                        placeholder="postgresql://user:password@host:5432/db_name?sslmode=require"
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-md text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                      />
                      <p className="text-[11px] text-slate-500">
                        Leave empty to automatically provision and migrate a database via the configured provisioner (Neon / Manual).
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowCreateTenantModal(false)}
                    className="px-3.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createTenantMutation.isPending}
                    className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-md transition disabled:opacity-50"
                  >
                    {createTenantMutation.isPending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Provisioning Database...</span>
                      </>
                    ) : (
                      <span>Create &amp; Provision Tenant</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
