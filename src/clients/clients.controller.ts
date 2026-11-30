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
  ApiResponse,
  ApiTags,
  ApiQuery,
} from "@nestjs/swagger";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../common/decorators/current-user.decorator";

import { CreateClientDto } from "./dto/create-client.dto";
import { UpdateClientDto } from "./dto/update-client.dto";
import { ClientsService } from "./clients.service";

@ApiTags("Clients")
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@RequirePermissions(PERMISSIONS.CLIENTS_READ)
@Controller("clients")
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.CLIENTS_WRITE)
  @ApiOperation({ summary: "Create client" })
  @ApiResponse({ status: 201, description: "Client created" })
  @ApiResponse({ status: 400, description: "Validation error" })
  async create(
    @Body() dto: CreateClientDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.clientsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: "List clients (paginated, searchable)" })
  @ApiResponse({ status: 200, description: "Paginated clients" })
  @ApiQuery({ name: "page", required: false, example: "1" })
  @ApiQuery({ name: "limit", required: false, example: "20" })
  @ApiQuery({
    name: "search",
    required: false,
    example: "Amina",
    description: "Search by firstName, lastName, phone or email",
  })
  async list(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("search") search?: string,
  ) {
    return this.clientsService.list(page, limit, search);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get client by id" })
  @ApiResponse({ status: 200, description: "Client" })
  @ApiResponse({ status: 404, description: "Not found" })
  async findOne(@Param("id") id: string) {
    return this.clientsService.findOne(id);
  }

  @Patch(":id")
  @RequirePermissions(PERMISSIONS.CLIENTS_WRITE)
  @ApiOperation({ summary: "Update client" })
  @ApiResponse({ status: 200, description: "Client updated" })
  @ApiResponse({ status: 404, description: "Not found" })
  async update(
    @Param("id") id: string,
    @Body() dto: UpdateClientDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.clientsService.update(id, dto, user);
  }
}
