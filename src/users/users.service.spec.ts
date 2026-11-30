import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";
import { UsersService } from "./users.service";

const admin: AuthenticatedUser = {
  sub: "admin-1",
  email: "admin@example.local",
  role: "ADMIN",
};

describe("UsersService", () => {
  const audit = { log: jest.fn().mockResolvedValue({}) };

  beforeEach(() => {
    audit.log.mockClear();
  });

  it("never selects a password hash when listing users", async () => {
    const prisma = {
      user: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const service = new UsersService(prisma as never, audit as never);

    await service.list("1", "20");
    expect(prisma.user.findMany.mock.calls[0][0].select).toEqual(
      expect.objectContaining({
        id: true,
        email: true,
        role: true,
        active: true,
      }),
    );
    expect(prisma.user.findMany.mock.calls[0][0].select).not.toHaveProperty(
      "passwordHash",
    );
  });

  it("audits a role change", async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: "u1",
          role: "RECEPTION",
          active: true,
        }),
        update: jest.fn().mockResolvedValue({
          id: "u1",
          role: "ACCOUNTANT",
          active: true,
        }),
      },
    };
    const service = new UsersService(prisma as never, audit as never);

    const result = await service.update(
      "u1",
      { role: "ACCOUNTANT" } as never,
      admin,
    );
    expect(result.role).toBe("ACCOUNTANT");
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "user.update",
        outcome: "success",
        resourceId: "u1",
      }),
    );
  });
});
