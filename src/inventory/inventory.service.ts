import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, PurchaseStatus, StockMovementType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { paginate, parsePagination } from "../common/utils/pagination";
import { isUniqueViolation } from "../common/prisma-errors";
import { assertOwnedAccess, getAccessScope } from "../common/access-scope";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";
import { AuditService } from "../audit/audit.service";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { CreateSupplierDto } from "./dto/create-supplier.dto";
import { CreatePurchaseDto } from "./dto/create-purchase.dto";
import { CreateStockMovementDto } from "./dto/create-stock-movement.dto";

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createProduct(dto: CreateProductDto, actor?: AuthenticatedUser) {
    const category = await this.prisma.productCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) throw new NotFoundException("Category not found");

    const product = await this.prisma.product
      .create({
        data: {
          sku: dto.sku.trim(),
          name: dto.name.trim(),
          categoryId: dto.categoryId,
          unit: dto.unit?.trim() || "piece",
          stock: dto.stock ?? 0,
          minStock: dto.minStock ?? 0,
          active: dto.active ?? true,
        },
        include: { category: true },
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) {
          throw new ConflictException("SKU already exists");
        }
        throw error;
      });

    await this.audit.log({
      actor: actor ?? null,
      action: "product.create",
      resource: "product",
      resourceId: product.id,
      outcome: "success",
      details: { sku: product.sku, categoryId: product.categoryId },
    });
    return product;
  }

  async listProducts(pageRaw?: string, limitRaw?: string, searchRaw?: string) {
    const { page, limit } = parsePagination(pageRaw, limitRaw);
    const search = (searchRaw ?? "").trim();
    const where: Prisma.ProductWhereInput = search
      ? {
          OR: [{ name: { contains: search } }, { sku: { contains: search } }],
        }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { category: true },
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginate(data, total, { page, limit });
  }

  async findProduct(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!product) throw new NotFoundException("Product not found");
    return product;
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Product not found");
    const data: Prisma.ProductUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.categoryId !== undefined)
      data.category = { connect: { id: dto.categoryId } };
    if (dto.unit !== undefined) data.unit = dto.unit.trim();
    if (dto.minStock !== undefined) data.minStock = dto.minStock;
    if (dto.active !== undefined) data.active = dto.active;

    const product = await this.prisma.product.update({ where: { id }, data });
    await this.audit.log({
      actor: actor ?? null,
      action: "product.update",
      resource: "product",
      resourceId: id,
      outcome: "success",
      details: { changes: Object.keys(dto) },
    });
    return product;
  }

  async listLowStock() {
    const products = await this.prisma.product.findMany({
      include: { category: true },
    });
    return products.filter((p) => p.active && p.stock <= p.minStock);
  }

  async createCategory(dto: CreateCategoryDto, actor?: AuthenticatedUser) {
    const category = await this.prisma.productCategory
      .create({
        data: { name: dto.name.trim() },
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) {
          throw new ConflictException("Category already exists");
        }
        throw error;
      });
    await this.audit.log({
      actor: actor ?? null,
      action: "category.create",
      resource: "category",
      resourceId: category.id,
      outcome: "success",
      details: { name: category.name },
    });
    return category;
  }

  async listCategories() {
    return this.prisma.productCategory.findMany();
  }

  async createSupplier(dto: CreateSupplierDto, actor?: AuthenticatedUser) {
    const supplier = await this.prisma.supplier.create({
      data: {
        name: dto.name.trim(),
        email: dto.email?.trim().toLowerCase() || null,
        phone: dto.phone?.trim() || null,
      },
    });
    await this.audit.log({
      actor: actor ?? null,
      action: "supplier.create",
      resource: "supplier",
      resourceId: supplier.id,
      outcome: "success",
      details: { name: supplier.name },
    });
    return supplier;
  }

  async listSuppliers() {
    return this.prisma.supplier.findMany();
  }

  async findSupplier(id: string) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id } });
    if (!supplier) throw new NotFoundException("Supplier not found");
    return supplier;
  }

  async updateSupplier(
    id: string,
    dto: CreateSupplierDto,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Supplier not found");
    const supplier = await this.prisma.supplier.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        email: dto.email?.trim().toLowerCase() || null,
        phone: dto.phone?.trim() || null,
      },
    });
    await this.audit.log({
      actor: actor ?? null,
      action: "supplier.update",
      resource: "supplier",
      resourceId: id,
      outcome: "success",
      details: { name: supplier.name },
    });
    return supplier;
  }

  async createPurchase(
    dto: CreatePurchaseDto,
    createdById: string,
    actor?: AuthenticatedUser,
  ) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) throw new NotFoundException("Supplier not found");

    if (dto.status && dto.status !== "RECEIVED") {
      throw new BadRequestException(
        "Only RECEIVED purchases can be registered",
      );
    }

    const totalCost =
      dto.items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0) ||
      0;

    return this.prisma.$transaction(
      async (tx) => {
        const productIds = Array.from(
          new Set(dto.items.map((item) => item.productId)),
        ).sort();
        for (const productId of productIds) {
          await tx.$queryRaw`SELECT id FROM products WHERE id = ${productId} FOR UPDATE`;
        }

        const purchase = await tx.purchase.create({
          data: {
            supplierId: dto.supplierId,
            status: PurchaseStatus.RECEIVED,
            createdById,
            totalCost,
          },
        });

        for (const item of dto.items) {
          const product = await tx.product.findUnique({
            where: { id: item.productId },
          });
          if (!product) throw new NotFoundException("Product not found");
          const newStock = product.stock + item.quantity;
          if (newStock < 0)
            throw new BadRequestException("Insufficient stock for purchase");
          await tx.purchaseItem.create({
            data: {
              purchaseId: purchase.id,
              productId: item.productId,
              quantity: item.quantity,
              unitCost: item.unitCost,
            },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              movementType: StockMovementType.IN,
              quantity: item.quantity,
              purchaseId: purchase.id,
              createdById,
              reference: purchase.id,
            },
          });
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: newStock },
          });
        }

        const result = await tx.purchase.findUnique({
          where: { id: purchase.id },
          include: { items: true, supplier: true },
        });

        await this.audit.log({
          actor: actor ?? null,
          action: "purchase.create",
          resource: "purchase",
          resourceId: purchase.id,
          outcome: "success",
          details: {
            supplierId: dto.supplierId,
            totalCost,
            items: dto.items.length,
          },
          tx,
        });

        return result;
      },
      {
        timeout: 10000,
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }

  async listPurchases(
    pageRaw?: string | number,
    limitRaw?: string | number,
    actor?: AuthenticatedUser,
  ) {
    const { page, limit } = parsePagination(pageRaw, limitRaw);
    const scope = getAccessScope(actor);
    const where: Prisma.PurchaseWhereInput = scope.purchaseOwnerId
      ? { createdById: scope.purchaseOwnerId }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.purchase.findMany({
        where,
        include: { items: true, supplier: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.purchase.count({ where }),
    ]);
    return paginate(data, total, { page, limit });
  }

  async findPurchase(id: string, actor?: AuthenticatedUser) {
    const scope = getAccessScope(actor);
    const purchase = await this.prisma.purchase.findUnique({
      where: { id },
      include: { items: true, supplier: true },
    });
    if (!purchase) throw new NotFoundException("Purchase not found");

    await assertOwnedAccess({
      scope,
      ownerId: purchase.createdById,
      resource: "purchase",
      resourceId: purchase.id,
      action: "purchase.read.denied",
      audit: this.audit,
    });
    return purchase;
  }

  async createMovement(
    dto: CreateStockMovementDto,
    createdById: string,
    actor?: AuthenticatedUser,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product) throw new NotFoundException("Product not found");

    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM products WHERE id = ${dto.productId} FOR UPDATE`;
        const current = await tx.product.findUnique({
          where: { id: dto.productId },
        });
        if (!current) throw new NotFoundException("Product not found");

        let stock = current.stock;
        if (dto.movementType === StockMovementType.IN) {
          stock = stock + dto.quantity;
        } else if (dto.movementType === StockMovementType.OUT) {
          stock = stock - dto.quantity;
          if (stock < 0)
            throw new BadRequestException("Insufficient stock for stock out");
        } else if (dto.movementType === StockMovementType.ADJUSTMENT) {
          stock = stock + dto.quantity;
          if (stock < 0)
            throw new BadRequestException(
              "Stock adjustment cannot create negative stock",
            );
        } else {
          stock = dto.quantity;
          if (stock < 0)
            throw new BadRequestException("Stock count cannot be negative");
        }

        const movement = await tx.stockMovement.create({
          data: {
            productId: dto.productId,
            movementType: dto.movementType,
            quantity: dto.quantity,
            reason: dto.reason ?? null,
            createdById,
            reference: dto.reference ?? null,
          },
        });
        await tx.product.update({
          where: { id: dto.productId },
          data: { stock },
        });

        await this.audit.log({
          actor: actor ?? null,
          action: "stockMovement.create",
          resource: "stockMovement",
          resourceId: movement.id,
          outcome: "success",
          details: {
            productId: dto.productId,
            movementType: dto.movementType,
            quantity: dto.quantity,
            previousStock: current.stock,
            newStock: stock,
          },
          tx,
        });
        return movement;
      },
      {
        timeout: 10000,
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }

  async listMovementsByProduct(productId: string, actor?: AuthenticatedUser) {
    const scope = getAccessScope(actor);
    return this.prisma.stockMovement.findMany({
      where: {
        productId,
        ...(scope.movementOwnerId
          ? { createdById: scope.movementOwnerId }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: { product: true },
    });
  }

  async findMovement(id: string, actor?: AuthenticatedUser) {
    const scope = getAccessScope(actor);
    const movement = await this.prisma.stockMovement.findUnique({
      where: { id },
      include: { product: true },
    });
    if (!movement) throw new NotFoundException("Stock movement not found");

    await assertOwnedAccess({
      scope,
      ownerId: movement.createdById,
      resource: "stockMovement",
      resourceId: movement.id,
      action: "stockMovement.read.denied",
      audit: this.audit,
    });
    return movement;
  }
}
