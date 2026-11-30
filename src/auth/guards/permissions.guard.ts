import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { PERMISSIONS_KEY } from "../../common/decorators/permissions.decorator";
import { ROLE_PERMISSIONS, type Permission } from "../../common/permissions";
import { AuditService } from "../../audit/audit.service";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const merged = this.reflector.getAllAndMerge<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const required = Array.from(new Set(merged ?? []));

    if (required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
      method?: string;
      originalUrl?: string;
    }>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException("Authentication required");
    }

    const granted = ROLE_PERMISSIONS[user.role] ?? [];
    const ok = required.every((p) => granted.includes(p));
    if (!ok) {
      await this.audit.log({
        actor: user,
        action: "access.denied",
        resource: "http",
        resourceId: request.originalUrl ?? null,
        outcome: "denied",
        details: { required, method: request.method },
      });
      throw new ForbiddenException("Insufficient permissions");
    }

    return true;
  }
}
