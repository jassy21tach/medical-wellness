import {
  Body,
  Controller,
  Get,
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
import { CreateEmployeeDto } from "./dto/create-employee.dto";
import { UpdateEmployeeDto } from "./dto/update-employee.dto";
import { EmployeesService } from "./employees.service";

@ApiTags("Employees")
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@RequirePermissions(PERMISSIONS.EMPLOYEES_READ)
@Controller("employees")
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.EMPLOYEES_WRITE)
  @ApiOperation({ summary: "Create employee" })
  @ApiResponse({ status: 201, description: "Employee created" })
  @ApiResponse({ status: 400, description: "Validation error" })
  async create(
    @Body() dto: CreateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: "List employees (paginated, searchable)" })
  @ApiQuery({ name: "page", required: false, example: "1" })
  @ApiQuery({ name: "limit", required: false, example: "20" })
  @ApiQuery({ name: "search", required: false, example: "Sara" })
  @ApiQuery({ name: "active", required: false, example: "true" })
  async list(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("search") search?: string,
    @Query("active") active?: string,
  ) {
    return this.employeesService.list(active);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get employee by id" })
  @ApiResponse({ status: 200, description: "Employee" })
  @ApiResponse({ status: 404, description: "Not found" })
  async findOne(@Param("id") id: string) {
    return this.employeesService.findOne(id);
  }

  @Patch(":id")
  @RequirePermissions(PERMISSIONS.EMPLOYEES_WRITE)
  @ApiOperation({ summary: "Update employee (including activate/deactivate)" })
  @ApiResponse({ status: 200, description: "Employee updated" })
  @ApiResponse({ status: 404, description: "Not found" })
  async update(
    @Param("id") id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.update(id, dto, user);
  }
}
