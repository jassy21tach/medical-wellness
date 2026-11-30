import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested,
} from "class-validator";
import { PurchaseStatus } from "@prisma/client";

export class CreatePurchaseItemDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000" })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiProperty({ example: 150 })
  @IsNumber()
  @Min(0)
  unitCost!: number;
}

export class CreatePurchaseDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000" })
  @IsUUID()
  supplierId!: string;

  @ApiPropertyOptional({
    enum: PurchaseStatus,
    example: PurchaseStatus.RECEIVED,
  })
  @IsOptional()
  @IsEnum(PurchaseStatus)
  status?: PurchaseStatus;

  @ApiProperty({ type: [CreatePurchaseItemDto] })
  @IsArray()
  @IsNotEmpty()
  @Type(() => CreatePurchaseItemDto)
  @ValidateNested({ each: true })
  items!: CreatePurchaseItemDto[];
}
