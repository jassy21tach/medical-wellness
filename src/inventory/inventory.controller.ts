import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";

import {
  CurrentUser,
  type AuthenticatedUser,
} from "../common/decorators/current-user.decorator";
import { InventoryService } from "./inventory.service";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { CreateSupplierDto } from "./dto/create-supplier.dto";
import { CreatePurchaseDto } from "./dto/create-purchase.dto";
import { ListPurchasesQueryDto } from "./dto/list-purchases-query.dto";
import { CreateStockMovementDto } from "./dto/create-stock-movement.dto";

@ApiTags("Inventory")
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@RequirePermissions(PERMISSIONS.INVENTORY_READ)
@Controller("inventory")
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post("products")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Create product" })
  @ApiResponse({ status: 201, description: "Product created" })
  async createProduct(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.createProduct(dto, user);
  }

  @Get("products")
  @ApiOperation({ summary: "List products (paginated, searchable)" })
  @ApiQuery({ name: "page", required: false, example: "1" })
  @ApiQuery({ name: "limit", required: false, example: "20" })
  @ApiQuery({ name: "search", required: false, example: "Therapy" })
  async listProducts(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("search") search?: string,
  ) {
    return this.inventoryService.listProducts(page, limit, search);
  }

  @Get("products/low-stock")
  @ApiOperation({ summary: "List low stock products" })
  async listLowStock() {
    return this.inventoryService.listLowStock();
  }

  @Get("products/:id")
  @ApiOperation({ summary: "Get product by id" })
  @ApiResponse({ status: 200, description: "Product" })
  @ApiResponse({ status: 404, description: "Not found" })
  async findProduct(@Param("id") id: string) {
    return this.inventoryService.findProduct(id);
  }

  @Patch("products/:id")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Update product" })
  @ApiResponse({ status: 200, description: "Product updated" })
  @ApiResponse({ status: 404, description: "Not found" })
  async updateProduct(
    @Param("id") id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.updateProduct(id, dto, user);
  }

  @Post("categories")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Create product category" })
  @ApiResponse({ status: 201, description: "Category created" })
  async createCategory(
    @Body() dto: CreateCategoryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.createCategory(dto, user);
  }

  @Get("categories")
  @ApiOperation({ summary: "List product categories" })
  async listCategories() {
    return this.inventoryService.listCategories();
  }

  @Get("categories/:id")
  @ApiOperation({ summary: "Get product category by id" })
  @ApiResponse({ status: 200, description: "Category" })
  @ApiResponse({ status: 404, description: "Not found" })
  async findCategory(@Param("id") id: string) {
    const category = await this.inventoryService.listCategories();
    const found = category.find((c) => c.id === id);
    if (!found) throw new NotFoundException("Category not found");
    return found;
  }

  @Post("suppliers")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Create supplier" })
  @ApiResponse({ status: 201, description: "Supplier created" })
  async createSupplier(
    @Body() dto: CreateSupplierDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.createSupplier(dto, user);
  }

  @Get("suppliers")
  @ApiOperation({ summary: "List suppliers" })
  async listSuppliers() {
    return this.inventoryService.listSuppliers();
  }

  @Get("suppliers/:id")
  @ApiOperation({ summary: "Get supplier by id" })
  @ApiResponse({ status: 200, description: "Supplier" })
  @ApiResponse({ status: 404, description: "Not found" })
  async findSupplier(@Param("id") id: string) {
    return this.inventoryService.findSupplier(id);
  }

  @Patch("suppliers/:id")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Update supplier" })
  @ApiResponse({ status: 200, description: "Supplier updated" })
  @ApiResponse({ status: 404, description: "Not found" })
  async updateSupplier(
    @Param("id") id: string,
    @Body() dto: CreateSupplierDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.updateSupplier(id, dto, user);
  }

  @Post("purchases")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Register purchase and add stock (IN movements)" })
  @ApiResponse({ status: 201, description: "Purchase registered" })
  async createPurchase(
    @Body() dto: CreatePurchaseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.createPurchase(dto, user.sub, user);
  }

  @Get("purchases")
  @ApiOperation({ summary: "List purchases" })
  async listPurchases(
    @Query() query: ListPurchasesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.listPurchases(query.page, query.limit, user);
  }

  @Get("purchases/:id")
  @ApiOperation({ summary: "Get purchase by id" })
  @ApiResponse({ status: 200, description: "Purchase" })
  @ApiResponse({ status: 404, description: "Not found" })
  async findPurchase(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.findPurchase(id, user);
  }

  @Post("stock/movements")
  @RequirePermissions(PERMISSIONS.INVENTORY_WRITE)
  @ApiOperation({ summary: "Create stock movement (IN/OUT/ADJUSTMENT/COUNT)" })
  @ApiResponse({ status: 201, description: "Stock movement created" })
  async createMovement(
    @Body() dto: CreateStockMovementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.createMovement(dto, user.sub, user);
  }

  @Get("stock/movements/:productId")
  @ApiOperation({ summary: "List stock movements by product" })
  async listMovementsByProduct(
    @Param("productId") productId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.listMovementsByProduct(productId, user);
  }
}
