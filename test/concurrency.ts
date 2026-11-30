import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { StockMovementType } from "@prisma/client";
import { AppointmentsService } from "../src/appointments/appointments.service";
import type { AuthenticatedUser } from "../src/common/decorators/current-user.decorator";
import { InventoryService } from "../src/inventory/inventory.service";
import { PrismaService } from "../src/prisma/prisma.service";

function loadEnv(): void {
  const path = resolve(process.cwd(), ".env");
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const index = line.indexOf("=");
    if (index < 0) continue;
    const key = line.slice(0, index).trim();
    const value = line
      .slice(index + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

const prisma = new PrismaService();
const audit = { log: async () => ({}) } as never;
const appointments = new AppointmentsService(prisma, audit);
const inventory = new InventoryService(prisma, audit);

async function appointmentConcurrency(actor: AuthenticatedUser): Promise<void> {
  const client =
    (await prisma.client.findFirst({ orderBy: { createdAt: "asc" } })) ??
    (await prisma.client.create({
      data: {
        firstName: "Concurrency",
        lastName: "Client",
        phone: "+212600000099",
      },
    }));
  const employee =
    (await prisma.employee.findFirst({
      where: { active: true },
      orderBy: { createdAt: "asc" },
    })) ??
    (await prisma.employee.create({
      data: { firstName: "Concurrency", lastName: "Employee" },
    }));

  const startAt = new Date("2100-01-01T10:00:00.000Z");
  const endAt = new Date("2100-01-01T11:00:00.000Z");
  await prisma.appointment.deleteMany({
    where: { employeeId: employee.id, startAt: { gte: startAt } },
  });

  const dto = {
    clientId: client.id,
    employeeId: employee.id,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    source: "PHONE" as const,
  };

  const results = await Promise.allSettled([
    appointments.create(dto, actor.sub, actor),
    appointments.create(dto, actor.sub, actor),
  ]);

  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");
  if (fulfilled.length !== 1 || rejected.length !== 1) {
    throw new Error(
      `Appointment concurrency expected 1 success and 1 conflict, got ${fulfilled.length}/${rejected.length}`,
    );
  }
  const reason = (rejected[0] as PromiseRejectedResult).reason;
  if (!(reason instanceof ConflictException)) {
    throw new Error(
      `Appointment concurrency rejection was not a conflict: ${String(reason)}`,
    );
  }

  const count = await prisma.appointment.count({
    where: { employeeId: employee.id, startAt, endAt },
  });
  if (count !== 1) {
    throw new Error(
      `Appointment concurrency stored ${count} rows instead of 1`,
    );
  }

  await prisma.appointment.deleteMany({
    where: { employeeId: employee.id, startAt: { gte: startAt } },
  });
  process.stdout.write("appointment concurrency: 1 created, 1 conflict\n");
}

async function stockConcurrency(actor: AuthenticatedUser): Promise<void> {
  const stamp = Date.now();
  const category = await prisma.productCategory.create({
    data: { name: `concurrency-category-${stamp}` },
  });
  const product = await prisma.product.create({
    data: {
      sku: `CONC-${stamp}`,
      name: `Concurrency product ${stamp}`,
      categoryId: category.id,
      stock: 100,
    },
  });

  const results = await Promise.allSettled([
    inventory.createMovement(
      {
        productId: product.id,
        movementType: StockMovementType.OUT,
        quantity: 60,
      },
      actor.sub,
      actor,
    ),
    inventory.createMovement(
      {
        productId: product.id,
        movementType: StockMovementType.OUT,
        quantity: 60,
      },
      actor.sub,
      actor,
    ),
  ]);

  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");
  if (fulfilled.length !== 1 || rejected.length !== 1) {
    throw new Error(
      `Stock concurrency expected 1 success and 1 rejection, got ${fulfilled.length}/${rejected.length}`,
    );
  }
  const reason = (rejected[0] as PromiseRejectedResult).reason;
  if (!(reason instanceof BadRequestException)) {
    throw new Error(
      `Stock concurrency rejection was not a stock error: ${String(reason)}`,
    );
  }

  const updated = await prisma.product.findUnique({
    where: { id: product.id },
  });
  if (!updated || updated.stock !== 40) {
    throw new Error(
      `Stock concurrency final stock was ${updated?.stock} instead of 40`,
    );
  }

  const movements = await prisma.stockMovement.count({
    where: { productId: product.id },
  });
  if (movements !== 1) {
    throw new Error(
      `Stock concurrency stored ${movements} movements instead of 1`,
    );
  }

  await prisma.stockMovement.deleteMany({ where: { productId: product.id } });
  await prisma.product.delete({ where: { id: product.id } });
  await prisma.productCategory.delete({ where: { id: category.id } });
  process.stdout.write(
    "stock concurrency: 1 movement, 1 rejection, final stock 40\n",
  );
}

async function main(): Promise<void> {
  await prisma.$connect();
  const user = await prisma.user.findFirst({
    where: { role: "ADMIN", active: true },
    orderBy: { createdAt: "asc" },
  });
  if (!user)
    throw new Error("No active ADMIN user found for concurrency checks");
  const actor: AuthenticatedUser = {
    sub: user.id,
    email: user.email,
    role: user.role,
  };

  await appointmentConcurrency(actor);
  await stockConcurrency(actor);
  process.stdout.write("concurrency checks passed\n");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
