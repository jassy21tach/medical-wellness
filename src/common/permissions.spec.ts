import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  roleHasPermission,
  type Permission,
} from "./permissions";

const receptionPermissions: Permission[] = [
  PERMISSIONS.CLIENTS_READ,
  PERMISSIONS.CLIENTS_WRITE,
  PERMISSIONS.APPOINTMENTS_READ,
  PERMISSIONS.APPOINTMENTS_WRITE,
];
const accountantPermissions: Permission[] = [
  PERMISSIONS.INVENTORY_READ,
  PERMISSIONS.INVENTORY_WRITE,
];

const sorted = (values: string[]) => [...values].sort();

describe("ROLE_PERMISSIONS", () => {
  it("gives ADMIN every permission", () => {
    expect(sorted(ROLE_PERMISSIONS.ADMIN)).toEqual(sorted(ALL_PERMISSIONS));
  });

  it("limits RECEPTION to clients and appointments", () => {
    expect(sorted(ROLE_PERMISSIONS.RECEPTION)).toEqual(
      sorted(receptionPermissions),
    );
  });

  it("limits ACCOUNTANT to inventory", () => {
    expect(sorted(ROLE_PERMISSIONS.ACCOUNTANT)).toEqual(
      sorted(accountantPermissions),
    );
  });

  it("denies unknown roles and missing roles", () => {
    expect(roleHasPermission("UNKNOWN", PERMISSIONS.CLIENTS_READ)).toBe(false);
    expect(roleHasPermission(undefined, PERMISSIONS.AUDIT_READ)).toBe(false);
    expect(roleHasPermission(null, PERMISSIONS.USERS_READ)).toBe(false);
  });

  it("checks each role against each permission", () => {
    for (const permission of ALL_PERMISSIONS) {
      expect(roleHasPermission("ADMIN", permission)).toBe(true);
      expect(roleHasPermission("RECEPTION", permission)).toBe(
        receptionPermissions.includes(permission),
      );
      expect(roleHasPermission("ACCOUNTANT", permission)).toBe(
        accountantPermissions.includes(permission),
      );
    }
  });
});
