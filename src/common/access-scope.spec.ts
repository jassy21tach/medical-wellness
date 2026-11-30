import { NotFoundException } from "@nestjs/common";
import type { AuthenticatedUser } from "./decorators/current-user.decorator";
import {
  assertOwnedAccess,
  canAccessOwned,
  getAccessScope,
  omitFields,
} from "./access-scope";

const reception: AuthenticatedUser = {
  sub: "reception-1",
  email: "reception@example.local",
  role: "RECEPTION",
};
const accountant: AuthenticatedUser = {
  sub: "accountant-1",
  email: "accountant@example.local",
  role: "ACCOUNTANT",
};
const admin: AuthenticatedUser = {
  sub: "admin-1",
  email: "admin@example.local",
  role: "ADMIN",
};

describe("getAccessScope", () => {
  it("keeps admin unrestricted", () => {
    const scope = getAccessScope(admin);
    expect(scope.isAdmin).toBe(true);
    expect(scope.denyAll).toBe(false);
    expect(scope.appointmentOwnerId).toBeNull();
    expect(scope.purchaseOwnerId).toBeNull();
    expect(scope.movementOwnerId).toBeNull();
    expect(scope.hideNotesInAppointmentList).toBe(false);
  });

  it("restricts reception appointments and hides notes in lists", () => {
    const scope = getAccessScope(reception);
    expect(scope.isAdmin).toBe(false);
    expect(scope.appointmentOwnerId).toBe("reception-1");
    expect(scope.hideNotesInAppointmentList).toBe(true);
  });

  it("restricts accountant purchases and movements", () => {
    const scope = getAccessScope(accountant);
    expect(scope.purchaseOwnerId).toBe("accountant-1");
    expect(scope.movementOwnerId).toBe("accountant-1");
    expect(scope.hideNotesInAppointmentList).toBe(false);
  });

  it("denies access when no actor is supplied", () => {
    expect(getAccessScope().isAdmin).toBe(false);
    expect(getAccessScope().denyAll).toBe(true);
    expect(getAccessScope(null).actorId).toBeNull();
    expect(canAccessOwned(getAccessScope(), "other")).toBe(false);
    expect(getAccessScope().appointmentOwnerId).not.toBeNull();
  });
});

describe("omitFields", () => {
  it("removes the requested fields without mutating the source", () => {
    const source = { id: "a1", notes: "private", startAt: "now" };
    const result = omitFields(source, ["notes"]);
    expect(result).toEqual({ id: "a1", startAt: "now" });
    expect(source.notes).toBe("private");
  });
});

describe("canAccessOwned", () => {
  it("allows only the owner or an admin", () => {
    expect(canAccessOwned(getAccessScope(reception), "reception-1")).toBe(true);
    expect(canAccessOwned(getAccessScope(reception), "other")).toBe(false);
    expect(canAccessOwned(getAccessScope(admin), "other")).toBe(true);
    expect(canAccessOwned(getAccessScope(), "other")).toBe(false);
  });
});

describe("assertOwnedAccess", () => {
  const audit = { log: jest.fn().mockResolvedValue({}) };

  beforeEach(() => {
    audit.log.mockClear();
  });

  it("allows an owned record without logging", async () => {
    await expect(
      assertOwnedAccess({
        scope: getAccessScope(reception),
        ownerId: "reception-1",
        resource: "appointment",
        resourceId: "a1",
        action: "appointment.read.denied",
        audit: audit as never,
      }),
    ).resolves.toBeUndefined();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it("throws NotFound and logs a denied foreign record", async () => {
    await expect(
      assertOwnedAccess({
        scope: getAccessScope(reception),
        ownerId: "another-user",
        resource: "appointment",
        resourceId: "a1",
        action: "appointment.read.denied",
        audit: audit as never,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "appointment.read.denied",
        outcome: "denied",
        resourceId: "a1",
      }),
    );
  });
});
