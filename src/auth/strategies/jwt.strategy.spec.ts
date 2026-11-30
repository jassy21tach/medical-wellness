import { UnauthorizedException } from "@nestjs/common";
import { JwtStrategy } from "./jwt.strategy";

function makeStrategy(user: unknown) {
  const config = {
    get: jest.fn().mockReturnValue("development-secret-1234567890"),
  };
  const prisma = { user: { findUnique: jest.fn().mockResolvedValue(user) } };
  const strategy = new JwtStrategy(config as never, prisma as never);
  return { strategy, prisma };
}

describe("JwtStrategy", () => {
  it("uses the current database role instead of the stale token role", async () => {
    const { strategy } = makeStrategy({
      id: "u1",
      email: "user@example.local",
      role: "ACCOUNTANT",
      active: true,
    });

    await expect(
      strategy.validate({
        sub: "u1",
        email: "user@example.local",
        role: "ADMIN",
      }),
    ).resolves.toEqual({
      sub: "u1",
      email: "user@example.local",
      role: "ACCOUNTANT",
    });
  });

  it("rejects deactivated users", async () => {
    const { strategy } = makeStrategy({
      id: "u1",
      email: "user@example.local",
      role: "ADMIN",
      active: false,
    });

    await expect(
      strategy.validate({
        sub: "u1",
        email: "user@example.local",
        role: "ADMIN",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects deleted users and missing subjects", async () => {
    const { strategy } = makeStrategy(null);

    await expect(
      strategy.validate({
        sub: "u1",
        email: "user@example.local",
        role: "ADMIN",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      strategy.validate({ sub: "", email: "", role: "ADMIN" }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
