import { AuditService } from "./audit.service";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";

const actor: AuthenticatedUser = {
  sub: "u1",
  email: "admin@example.local",
  role: "ADMIN",
};

describe("AuditService", () => {
  it("writes through the default client", async () => {
    const prisma = {
      auditLog: { create: jest.fn().mockResolvedValue({ id: "a1" }) },
    };
    const service = new AuditService(prisma as never);

    await service.log({
      actor,
      action: "client.create",
      resource: "client",
      resourceId: "c1",
      outcome: "success",
      details: { name: "Amina" },
    });

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: "u1",
        actorRole: "ADMIN",
        action: "client.create",
        resource: "client",
        resourceId: "c1",
        outcome: "success",
        details: JSON.stringify({ name: "Amina" }),
      },
    });
  });

  it("writes through a supplied transaction client", async () => {
    const prisma = { auditLog: { create: jest.fn() } };
    const tx = {
      auditLog: { create: jest.fn().mockResolvedValue({ id: "a2" }) },
    };
    const service = new AuditService(prisma as never);

    await service.log({
      actor: null,
      action: "appointment.create",
      resource: "appointment",
      outcome: "success",
      tx: tx as never,
    });

    expect(tx.auditLog.create).toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });
});
