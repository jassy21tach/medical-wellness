import type { UserRole } from "@prisma/client";
import { AppointmentsController } from "../appointments/appointments.controller";
import { AuditController } from "../audit/audit.controller";
import { ClientsController } from "../clients/clients.controller";
import { EmployeesController } from "../employees/employees.controller";
import { InventoryController } from "../inventory/inventory.controller";
import { UsersController } from "../users/users.controller";
import { PERMISSIONS_KEY } from "./decorators/permissions.decorator";
import { PERMISSIONS, roleHasPermission, type Permission } from "./permissions";

type Role = UserRole;

interface Endpoint {
  controller: { name: string; prototype: Record<string, unknown> };
  method: string;
  path: string;
  required: Permission[];
  allow: Role[];
}

const ALL_ROLES: Role[] = ["ADMIN", "RECEPTION", "ACCOUNTANT"];
const ADMIN: Role[] = ["ADMIN"];
const RECEPTION: Role[] = ["ADMIN", "RECEPTION"];
const ACCOUNTANT: Role[] = ["ADMIN", "ACCOUNTANT"];

const endpoints: Endpoint[] = [
  {
    controller: ClientsController as never,
    method: "create",
    path: "POST /clients",
    required: [PERMISSIONS.CLIENTS_READ, PERMISSIONS.CLIENTS_WRITE],
    allow: RECEPTION,
  },
  {
    controller: ClientsController as never,
    method: "list",
    path: "GET /clients",
    required: [PERMISSIONS.CLIENTS_READ],
    allow: RECEPTION,
  },
  {
    controller: ClientsController as never,
    method: "findOne",
    path: "GET /clients/:id",
    required: [PERMISSIONS.CLIENTS_READ],
    allow: RECEPTION,
  },
  {
    controller: ClientsController as never,
    method: "update",
    path: "PATCH /clients/:id",
    required: [PERMISSIONS.CLIENTS_READ, PERMISSIONS.CLIENTS_WRITE],
    allow: RECEPTION,
  },
  {
    controller: EmployeesController as never,
    method: "create",
    path: "POST /employees",
    required: [PERMISSIONS.EMPLOYEES_READ, PERMISSIONS.EMPLOYEES_WRITE],
    allow: ADMIN,
  },
  {
    controller: EmployeesController as never,
    method: "list",
    path: "GET /employees",
    required: [PERMISSIONS.EMPLOYEES_READ],
    allow: ADMIN,
  },
  {
    controller: EmployeesController as never,
    method: "findOne",
    path: "GET /employees/:id",
    required: [PERMISSIONS.EMPLOYEES_READ],
    allow: ADMIN,
  },
  {
    controller: EmployeesController as never,
    method: "update",
    path: "PATCH /employees/:id",
    required: [PERMISSIONS.EMPLOYEES_READ, PERMISSIONS.EMPLOYEES_WRITE],
    allow: ADMIN,
  },
  {
    controller: AppointmentsController as never,
    method: "create",
    path: "POST /appointments",
    required: [PERMISSIONS.APPOINTMENTS_READ, PERMISSIONS.APPOINTMENTS_WRITE],
    allow: RECEPTION,
  },
  {
    controller: AppointmentsController as never,
    method: "list",
    path: "GET /appointments",
    required: [PERMISSIONS.APPOINTMENTS_READ],
    allow: RECEPTION,
  },
  {
    controller: AppointmentsController as never,
    method: "findOne",
    path: "GET /appointments/:id",
    required: [PERMISSIONS.APPOINTMENTS_READ],
    allow: RECEPTION,
  },
  {
    controller: AppointmentsController as never,
    method: "update",
    path: "PATCH /appointments/:id",
    required: [PERMISSIONS.APPOINTMENTS_READ, PERMISSIONS.APPOINTMENTS_WRITE],
    allow: RECEPTION,
  },
  {
    controller: AppointmentsController as never,
    method: "cancel",
    path: "PATCH /appointments/:id/cancel",
    required: [PERMISSIONS.APPOINTMENTS_READ, PERMISSIONS.APPOINTMENTS_WRITE],
    allow: RECEPTION,
  },
  {
    controller: InventoryController as never,
    method: "createProduct",
    path: "POST /inventory/products",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "listProducts",
    path: "GET /inventory/products",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "listLowStock",
    path: "GET /inventory/products/low-stock",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "findProduct",
    path: "GET /inventory/products/:id",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "updateProduct",
    path: "PATCH /inventory/products/:id",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "createCategory",
    path: "POST /inventory/categories",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "listCategories",
    path: "GET /inventory/categories",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "findCategory",
    path: "GET /inventory/categories/:id",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "createSupplier",
    path: "POST /inventory/suppliers",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "listSuppliers",
    path: "GET /inventory/suppliers",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "findSupplier",
    path: "GET /inventory/suppliers/:id",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "updateSupplier",
    path: "PATCH /inventory/suppliers/:id",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "createPurchase",
    path: "POST /inventory/purchases",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "listPurchases",
    path: "GET /inventory/purchases",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "findPurchase",
    path: "GET /inventory/purchases/:id",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "createMovement",
    path: "POST /inventory/stock/movements",
    required: [PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE],
    allow: ACCOUNTANT,
  },
  {
    controller: InventoryController as never,
    method: "listMovementsByProduct",
    path: "GET /inventory/stock/movements/:productId",
    required: [PERMISSIONS.INVENTORY_READ],
    allow: ACCOUNTANT,
  },
  {
    controller: UsersController as never,
    method: "create",
    path: "POST /users",
    required: [PERMISSIONS.USERS_WRITE],
    allow: ADMIN,
  },
  {
    controller: UsersController as never,
    method: "list",
    path: "GET /users",
    required: [PERMISSIONS.USERS_READ],
    allow: ADMIN,
  },
  {
    controller: UsersController as never,
    method: "update",
    path: "PATCH /users/:id",
    required: [PERMISSIONS.USERS_WRITE],
    allow: ADMIN,
  },
  {
    controller: AuditController as never,
    method: "list",
    path: "GET /audit",
    required: [PERMISSIONS.AUDIT_READ],
    allow: ADMIN,
  },
];

function metadata(endpoint: Endpoint): Permission[] {
  const classPermissions = (Reflect.getMetadata(
    PERMISSIONS_KEY,
    endpoint.controller,
  ) ?? []) as Permission[];
  const methodPermissions = (Reflect.getMetadata(
    PERMISSIONS_KEY,
    endpoint.controller.prototype[endpoint.method] as object,
  ) ?? []) as Permission[];
  return Array.from(new Set([...classPermissions, ...methodPermissions]));
}

describe("RBAC endpoint matrix", () => {
  it("covers every permission-decorated controller method", () => {
    expect(endpoints).toHaveLength(34);
    for (const endpoint of endpoints) {
      expect(typeof endpoint.controller.prototype[endpoint.method]).toBe(
        "function",
      );
      expect(metadata(endpoint)).toEqual(endpoint.required);
    }
  });

  it("allows and denies each role for every endpoint", () => {
    for (const endpoint of endpoints) {
      const required = metadata(endpoint);
      for (const role of ALL_ROLES) {
        const allowed = required.every((permission) =>
          roleHasPermission(role, permission),
        );
        expect({
          path: endpoint.path,
          role,
          allowed,
        }).toEqual({
          path: endpoint.path,
          role,
          allowed: endpoint.allow.includes(role),
        });
      }
    }
  });
});
