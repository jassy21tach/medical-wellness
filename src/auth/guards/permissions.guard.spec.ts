import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { PERMISSIONS } from "../../common/permissions";
import { PermissionsGuard } from "./permissions.guard";

const users: Record<string, AuthenticatedUser> = {
  ADMIN: { sub: "u-admin", email: "admin@example.local", role: "ADMIN" },
  RECEPTION: {
    sub: "u-reception",
    email: "reception@example.local",
    role: "RECEPTION",
  },
  ACCOUNTANT: {
    sub: "u-accountant",
    email: "accountant@example.local",
    role: "ACCOUNTANT",
  },
};

function makeContext(
  user: AuthenticatedUser | undefined,
  required: string[],
  merged: string[],
) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        user,
        method: "GET",
        originalUrl: "/api/v1/users",
      }),
    }),
    getHandler: () => {},
    getClass: () => {},
    _required: required,
    _merged: merged,
  } as unknown as ExecutionContext;
}

function makeReflector(merged: string[]) {
  return {
    getAllAndMerge: jest.fn().mockReturnValue(merged),
  } as unknown as Reflector;
}

describe("PermissionsGuard", () => {
  const audit = { log: jest.fn().mockResolvedValue({}) };

  beforeEach(() => {
    audit.log.mockClear();
  });

  it("allows a route without permission metadata", async () => {
    const guard = new PermissionsGuard(makeReflector([]), audit as never);
    await expect(
      guard.canActivate(makeContext(users.RECEPTION, [], [])),
    ).resolves.toBe(true);
  });

  it("allows ADMIN with merged class and method permissions", async () => {
    const required = [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_WRITE];
    const guard = new PermissionsGuard(makeReflector(required), audit as never);
    await expect(
      guard.canActivate(makeContext(users.ADMIN, [], required)),
    ).resolves.toBe(true);
    expect(audit.log).not.toHaveBeenCalled();
  });

  it("denies RECEPTION for users permissions and audits the attempt", async () => {
    const required = [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_WRITE];
    const guard = new PermissionsGuard(makeReflector(required), audit as never);
    await expect(
      guard.canActivate(makeContext(users.RECEPTION, [], required)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "access.denied",
        outcome: "denied",
        details: expect.objectContaining({ required }),
      }),
    );
  });

  it("denies ACCOUNTANT for appointment permissions", async () => {
    const required = [PERMISSIONS.APPOINTMENTS_READ];
    const guard = new PermissionsGuard(makeReflector(required), audit as never);
    await expect(
      guard.canActivate(makeContext(users.ACCOUNTANT, [], required)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows RECEPTION for merged clients read and write", async () => {
    const required = [PERMISSIONS.CLIENTS_READ, PERMISSIONS.CLIENTS_WRITE];
    const guard = new PermissionsGuard(makeReflector(required), audit as never);
    await expect(
      guard.canActivate(makeContext(users.RECEPTION, [], required)),
    ).resolves.toBe(true);
  });

  it("denies unauthenticated requests", async () => {
    const guard = new PermissionsGuard(
      makeReflector([PERMISSIONS.CLIENTS_READ]),
      audit as never,
    );
    await expect(
      guard.canActivate(makeContext(undefined, [], [PERMISSIONS.CLIENTS_READ])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
