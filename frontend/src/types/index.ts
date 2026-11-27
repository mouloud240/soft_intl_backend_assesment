export type UserRole = "SUPER_ADMIN" | "TENANT_ADMIN" | "TENANT_USER";
export type MemberRole = "ADMIN" | "USER";
export type ProjectStatus = "ACTIVE" | "ARCHIVED";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type AuditAction = "CREATE" | "UPDATE" | "DELETE";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  tenantId?: string | null;
  isActive: boolean;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  dbUrl: string;
  planId: string;
  isActive: boolean;
  plan?: Plan;
  _count?: {
    users: number;
  };
}

export interface Feature {
  id: string;
  key: string;
  label: string;
  description?: string | null;
}

export interface PlanFeature {
  id: string;
  planId: string;
  featureId: string;
  enabled: boolean;
  feature: Feature;
}

export interface Plan {
  id: string;
  name: string;
  description?: string | null;
  price?: number | null;
  isActive: boolean;
  features?: PlanFeature[];
}

export interface Member {
  id: string;
  userId: string;
  displayName: string;
  role: MemberRole;
  isActive: boolean;
}

export interface Project {
  id: string;
  name: string;
  description?: string | null;
  status: ProjectStatus;
  createdById: string;
  createdBy: {
    id: string;
    displayName: string;
    role: MemberRole;
  };
  _count?: {
    tasks: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: Priority;
  projectId: string;
  assigneeId?: string | null;
  assignee?: {
    id: string;
    displayName: string;
    role: MemberRole;
  } | null;
  createdById: string;
  createdBy: {
    id: string;
    displayName: string;
    role: MemberRole;
  };
  dueDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  memberId: string;
  changes?: Record<string, unknown> | null;
  createdAt: string;
  member: {
    id: string;
    displayName: string;
    role: MemberRole;
  };
}

export interface AnalyticsOverview {
  totalProjects: number;
  totalTasks: number;
  totalMembers: number;
  tasksByStatus: Array<{ status: TaskStatus; count: number }>;
  tasksByPriority: Array<{ priority: Priority; count: number }>;
}
