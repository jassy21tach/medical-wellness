import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    actor?: AuthenticatedUser | null;
    action: string;
    resource: string;
    resourceId?: string | null;
    outcome: string;
    details?: unknown;
    tx?: Prisma.TransactionClient;
  }) {
    const client = params.tx ?? this.prisma;
    return client.auditLog.create({
      data: {
        actorId: params.actor?.sub ?? null,
        actorRole: params.actor?.role ?? null,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId ?? null,
        outcome: params.outcome,
        details:
          params.details === undefined ? null : JSON.stringify(params.details),
      },
    });
  }

  async list(pageRaw?: string, limitRaw?: string) {
    const page = Math.max(1, Number.parseInt(pageRaw ?? "1", 10) || 1);
    let limit = Number.parseInt(limitRaw ?? "20", 10);
    if (Number.isNaN(limit) || limit < 1) limit = 20;
    limit = Math.min(limit, 100);
    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count(),
    ]);
    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
