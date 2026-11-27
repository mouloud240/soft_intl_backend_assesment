export interface DbProvisioner {
  createDatabase(tenantSlug: string): Promise<{ dbUrl: string }>;
  deleteDatabase(tenantSlug: string): Promise<void>;
}
