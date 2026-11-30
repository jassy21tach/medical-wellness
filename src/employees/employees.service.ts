import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";
import { AuditService } from "../audit/audit.service";
import { CreateEmployeeDto } from "./dto/create-employee.dto";
import { UpdateEmployeeDto } from "./dto/update-employee.dto";

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateEmployeeDto, actor?: AuthenticatedUser) {
    const employee = await this.prisma.employee.create({
      data: {
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        active: dto.active ?? true,
      },
    });
    await this.audit.log({
      actor: actor ?? null,
      action: "employee.create",
      resource: "employee",
      resourceId: employee.id,
      outcome: "success",
      details: { active: employee.active },
    });
    return employee;
  }

  async list(activeRaw?: string) {
    const where: Prisma.EmployeeWhereInput = {};
    if (activeRaw !== undefined && activeRaw !== "") {
      where.active = activeRaw.toLowerCase() === "true";
    }
    return this.prisma.employee.findMany({
      where,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
  }

  async findOne(id: string) {
    const employee = await this.prisma.employee.findUnique({ where: { id } });
    if (!employee) {
      throw new NotFoundException("Employee not found");
    }
    return employee;
  }

  async update(id: string, dto: UpdateEmployeeDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Employee not found");
    }
    const data: Prisma.EmployeeUpdateInput = {};
    if (dto.firstName !== undefined) data.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) data.lastName = dto.lastName.trim();
    if (dto.active !== undefined) data.active = dto.active;

    const employee = await this.prisma.employee.update({ where: { id }, data });
    await this.audit.log({
      actor: actor ?? null,
      action: "employee.update",
      resource: "employee",
      resourceId: id,
      outcome: "success",
      details: { changes: Object.keys(dto) },
    });
    return employee;
  }
}
