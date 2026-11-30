import { NotFoundException } from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedUser } from "./decorators/current-user.decorator";

export interface AccessScope {
  actor: AuthenticatedUser | null;
  isAdmin: boolean;
  denyAll: boolean;
  actorId: string | null;
  appointmentOwnerId: string | null;
  purchaseOwnerId: string | null;
  movementOwnerId: string | null;
  hideNotesInAppointmentList: boolean;
}

const NOT_FOUND_LABELS = {
  appointment: "Appointment",
  purchase: "Purchase",
  stockMovement: "Stock movement",
} as const;

const DENY_OWNER_ID = "__deny_all__";

export function getAccessScope(actor?: AuthenticatedUser | null): AccessScope {
  if (!actor) {
    return {
      actor: null,
      isAdmin: false,
      denyAll: true,
      actorId: null,
      appointmentOwnerId: DENY_OWNER_ID,
      purchaseOwnerId: DENY_OWNER_ID,
      movementOwnerId: DENY_OWNER_ID,
      hideNotesInAppointmentList: false,
    };
  }

  const isAdmin = actor.role === "ADMIN";
  return {
    actor,
    isAdmin,
    denyAll: false,
    actorId: actor.sub,
    appointmentOwnerId: isAdmin ? null : actor.sub,
    purchaseOwnerId: isAdmin ? null : actor.sub,
    movementOwnerId: isAdmin ? null : actor.sub,
    hideNotesInAppointmentList: actor.role === "RECEPTION",
  };
}

export function canAccessOwned(
  scope: AccessScope,
  ownerId: string | null | undefined,
): boolean {
  return (
    !scope.denyAll &&
    (scope.isAdmin || (!!scope.actorId && ownerId === scope.actorId))
  );
}

export function omitFields<T extends object>(
  value: T,
  fields: readonly string[],
): T {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }
  const copy = { ...(value as Record<string, unknown>) };
  for (const field of fields) {
    delete copy[field];
  }
  return copy as T;
}

export async function assertOwnedAccess(params: {
  scope: AccessScope;
  ownerId: string | null | undefined;
  resource: keyof typeof NOT_FOUND_LABELS;
  resourceId: string;
  action: string;
  audit: AuditService;
}): Promise<void> {
  if (canAccessOwned(params.scope, params.ownerId)) return;

  await params.audit.log({
    actor: params.scope.actor,
    action: params.action,
    resource: params.resource,
    resourceId: params.resourceId,
    outcome: "denied",
    details: { reason: "ownership", ownerId: params.ownerId ?? null },
  });
  throw new NotFoundException(`${NOT_FOUND_LABELS[params.resource]} not found`);
}
