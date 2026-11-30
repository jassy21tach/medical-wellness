import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBooleanString,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { PaginationQueryDto } from "../../common/dto/pagination-query.dto";

export class ListEmployeesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: "Sara" })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ example: "true" })
  @IsOptional()
  @IsBooleanString()
  active?: string;
}
