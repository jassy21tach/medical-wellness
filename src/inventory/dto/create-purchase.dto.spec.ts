import { BadRequestException, ValidationPipe } from "@nestjs/common";
import {
  CreatePurchaseDto,
  CreatePurchaseItemDto,
} from "./create-purchase.dto";

const SUPPLIER_ID = "550e8400-e29b-41d4-a716-446655440000";
const PRODUCT_ID = "550e8400-e29b-41d4-a716-446655440001";

function makePipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  });
}

function metadata() {
  return { type: "body" as const, metatype: CreatePurchaseDto };
}

describe("CreatePurchaseDto", () => {
  it("keeps nested items intact through implicit conversion", async () => {
    const result = (await makePipe().transform(
      {
        supplierId: SUPPLIER_ID,
        items: [{ productId: PRODUCT_ID, quantity: 2, unitCost: 10 }],
      },
      metadata(),
    )) as CreatePurchaseDto;

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toBeInstanceOf(CreatePurchaseItemDto);
    expect(result.items[0]).toMatchObject({
      productId: PRODUCT_ID,
      quantity: 2,
      unitCost: 10,
    });
  });

  it("validates nested item fields", async () => {
    await expect(
      makePipe().transform(
        {
          supplierId: SUPPLIER_ID,
          items: [{ productId: "not-a-uuid", quantity: 0, unitCost: -1 }],
        },
        metadata(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
