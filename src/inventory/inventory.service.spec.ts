import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, PurchaseStatus, StockMovementType } from "@prisma/client";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";
import { InventoryService } from "./inventory.service";

type InventoryPrismaMocks = {
  purchase: {
    findMany: jest.Mock;
    count: jest.Mock;
    findUnique: jest.Mock;
  };
  stockMovement: { findMany: jest.Mock };
  productCategory: { findUnique: jest.Mock; create: jest.Mock };
  product: { create: jest.Mock };
};

const prismaMocks = (prisma: never): InventoryPrismaMocks =>
  prisma as unknown as InventoryPrismaMocks;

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

function makePrisma(overrides: Record<string, unknown> = {}) {
  const mockTx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: "p1" }]),
    purchase: { create: jest.fn(), findUnique: jest.fn() },
    purchaseItem: { create: jest.fn() },
    stockMovement: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    product: { findUnique: jest.fn(), update: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(
      async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
        callback(mockTx),
    ),
    ...mockTx,
    productCategory: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
    },
    product: {
      ...mockTx.product,
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    supplier: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    purchase: { ...mockTx.purchase, findMany: jest.fn(), count: jest.fn() },
    stockMovement: { ...mockTx.stockMovement },
  } as unknown as never;
  for (const [key, value] of Object.entries(overrides)) {
    (prisma as Record<string, unknown>)[key] = value;
  }
  return { prisma, mockTx };
}

describe("InventoryService", () => {
  const audit = { log: jest.fn().mockResolvedValue({}) };

  beforeEach(() => {
    audit.log.mockClear();
  });

  it("rejects a stock OUT that would create negative stock", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.product.findUnique.mockResolvedValue({ id: "p1", stock: 5 });
    const service = new InventoryService(prisma, audit as never);

    await expect(
      service.createMovement(
        {
          productId: "p1",
          movementType: StockMovementType.OUT,
          quantity: 6,
        } as never,
        accountant.sub,
        accountant,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockTx.stockMovement.create).not.toHaveBeenCalled();
  });

  it("creates an IN movement, updates stock and audits it", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.product.findUnique.mockResolvedValue({ id: "p1", stock: 10 });
    mockTx.stockMovement.create.mockResolvedValue({
      id: "m1",
      productId: "p1",
      movementType: StockMovementType.IN,
      quantity: 4,
    });
    const service = new InventoryService(prisma, audit as never);

    const result = await service.createMovement(
      {
        productId: "p1",
        movementType: StockMovementType.IN,
        quantity: 4,
      } as never,
      accountant.sub,
      accountant,
    );

    expect(result.id).toBe("m1");
    expect(mockTx.product.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { stock: 14 } }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "stockMovement.create",
        outcome: "success",
        details: expect.objectContaining({ newStock: 14 }),
      }),
    );
  });

  it("filters purchases to the accountant's own records", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.purchase.findMany.mockResolvedValue([]);
    prismaAny.purchase.count.mockResolvedValue(0);
    const service = new InventoryService(prisma, audit as never);

    await service.listPurchases("1", "20", accountant);
    expect(prismaAny.purchase.findMany.mock.calls[0][0].where).toEqual({
      createdById: "accountant-1",
    });

    await service.listPurchases("1", "20", admin);
    expect(prismaAny.purchase.findMany.mock.calls[1][0].where).toEqual({});
  });

  it("hides a foreign purchase behind NotFound and logs the denial", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.purchase.findUnique.mockResolvedValue({
      id: "purchase-1",
      createdById: "other-user",
      status: PurchaseStatus.RECEIVED,
    });
    const service = new InventoryService(prisma, audit as never);

    await expect(
      service.findPurchase("purchase-1", accountant),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "purchase.read.denied",
        outcome: "denied",
      }),
    );
  });

  it("filters stock movements by owner for non-admin callers", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.stockMovement.findMany.mockResolvedValue([]);
    const service = new InventoryService(prisma, audit as never);

    await service.listMovementsByProduct("p1", accountant);
    expect(prismaAny.stockMovement.findMany.mock.calls[0][0].where).toEqual({
      productId: "p1",
      createdById: "accountant-1",
    });

    await service.listMovementsByProduct("p1", admin);
    expect(prismaAny.stockMovement.findMany.mock.calls[1][0].where).toEqual({
      productId: "p1",
    });
  });

  it("maps duplicate SKU to 409", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.productCategory.findUnique.mockResolvedValue({ id: "c1" });
    prismaAny.product.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("unique", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["sku"] },
      }),
    );
    const service = new InventoryService(prisma, audit as never);

    await expect(
      service.createProduct(
        { sku: "DUP", name: "Duplicate", categoryId: "c1" } as never,
        admin,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("maps duplicate category name to 409", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.productCategory.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("unique", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["name"] },
      }),
    );
    const service = new InventoryService(prisma, audit as never);

    await expect(
      service.createCategory({ name: "Duplicate" } as never, admin),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
