import type { UserRole } from "@prisma/client";

export const PERMISSIONS = {
  CLIENTS_READ: "clients:read",
  CLIENTS_WRITE: "clients:write",
  EMPLOYEES_READ: "employees:read",
  EMPLOYEES_WRITE: "employees:write",
  APPOINTMENTS_READ: "appointments:read",
  APPOINTMENTS_WRITE: "appointments:write",
  INVENTORY_READ: "inventory:read",
  INVENTORY_WRITE: "inventory:write",
  USERS_READ: "users:read",
  USERS_WRITE: "users:write",
  AUDIT_READ: "audit:read",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: ALL_PERMISSIONS,
  RECEPTION: [
    PERMISSIONS.CLIENTS_READ,
    PERMISSIONS.CLIENTS_WRITE,
    PERMISSIONS.APPOINTMENTS_READ,
    PERMISSIONS.APPOINTMENTS_WRITE,
  ],
  ACCOUNTANT: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
};

export function roleHasPermission(
  role: UserRole | string | undefined | null,
  permission: Permission,
): boolean {
  if (!role) return false;
  const granted = ROLE_PERMISSIONS[role as UserRole];
  return granted ? granted.includes(permission) : false;
}
