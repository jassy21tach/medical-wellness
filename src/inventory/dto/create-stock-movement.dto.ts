import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";
import { StockMovementType } from "@prisma/client";

export class CreateStockMovementDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000" })
  @IsUUID()
  productId!: string;
  @ApiProperty({ enum: StockMovementType, example: StockMovementType.IN })
  @IsEnum(StockMovementType)
  movementType!: StockMovementType;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(0)
  quantity!: number;

  @ApiPropertyOptional({ example: "Restock from supplier" })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;

  @ApiPropertyOptional({
    example: "purchase-550e8400-e29b-41d4-a716-446655440000",
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reference?: string;
}
