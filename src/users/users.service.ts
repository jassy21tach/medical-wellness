import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { PrismaService } from "../prisma/prisma.service";
import { paginate, parsePagination } from "../common/utils/pagination";
import { isUniqueViolation } from "../common/prisma-errors";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";
import { AuditService } from "../audit/audit.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";

const select = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateUserDto, actor: AuthenticatedUser) {
    const email = dto.email.trim().toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException("Email already exists");
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user
      .create({
        data: {
          email,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          role: dto.role,
          active: dto.active ?? true,
        },
        select,
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) {
          throw new ConflictException("Email already exists");
        }
        throw error;
      });
    await this.audit.log({
      actor,
      action: "user.create",
      resource: "user",
      resourceId: user.id,
      outcome: "success",
      details: { role: user.role },
    });
    return user;
  }

  async list(pageRaw?: string, limitRaw?: string) {
    const { page, limit } = parsePagination(pageRaw, limitRaw);
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        select,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count(),
    ]);
    return paginate(data, total, { page, limit });
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("User not found");
    const data: Record<string, unknown> = {};
    if (dto.firstName !== undefined) data.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) data.lastName = dto.lastName.trim();
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.password !== undefined) {
      data.passwordHash = await bcrypt.hash(dto.password, 12);
    }
    const user = await this.prisma.user.update({ where: { id }, data, select });
    await this.audit.log({
      actor,
      action: "user.update",
      resource: "user",
      resourceId: user.id,
      outcome: "success",
      details: { role: user.role, active: user.active },
    });
    return user;
  }
}
