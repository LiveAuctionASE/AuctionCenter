import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import {
  CurrentUser,
  OptionalAuth,
  RequireRoles,
  type AuthUser,
} from "../auth/auth-context";
import { LotsService } from "./lots.service";
import {
  CreateLotDto,
  createLotSchema,
  LotQueryDto,
  lotQuerySchema,
  UpdateLotDto,
  updateLotSchema,
  type CreateLotInput,
  type LotListQuery,
  type UpdateLotInput,
} from "./dto/lot.dto";

const STAFF = ["admin", "auction-manager", "cataloguer"] as const;

@ApiTags("Lots")
@Controller()
export class LotsController {
  constructor(private readonly lots: LotsService) {}

  @Post("v1/auctions/:auctionId/lots")
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiParam({ name: "auctionId", format: "uuid" })
  @ApiBody({ type: CreateLotDto })
  @ApiOperation({
    summary: "Create a draft lot under an auction",
    description:
      "Lot number is unique in its auction; the default closing time is the auction end.",
  })
  create(
    @Param("auctionId", new ParseUUIDPipe()) auctionId: string,
    @Body({ schema: createLotSchema }) body: CreateLotInput,
    @Headers("authorization") authorization: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.create(auctionId, body, user!, authorization);
  }

  @Get("v1/lots")
  @OptionalAuth()
  @ApiOperation({
    summary: "Search lots",
    description:
      "Supports page, limit, auctionId, status, search, sortBy and sortOrder. Public output omits reserve price.",
  })
  @ApiQuery({ type: LotQueryDto })
  list(
    @Query({ schema: lotQuerySchema }) query: LotListQuery,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.list(query, user);
  }

  @Get("v1/lots/:id")
  @OptionalAuth()
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOperation({
    summary: "Get lot details and media references",
    description:
      "Public callers only see published lots. Reserve price is returned to auction staff only.",
  })
  get(
    @Param("id", new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.get(id, user);
  }

  @Patch("v1/lots/:id")
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiBody({
    type: UpdateLotDto,
    description:
      "At least one editable lot field. Lifecycle and audit fields are managed by Auction Service.",
  })
  @ApiOperation({
    summary: "Update a lot in a draft auction",
    description: "No lifecycle status or actor field is accepted.",
  })
  update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body({ schema: updateLotSchema }) body: UpdateLotInput,
    @Headers("authorization") authorization: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.update(id, body, user!, authorization);
  }

  @Delete("v1/lots/:id")
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Deactivate a draft lot",
    description: "Does not delete lots with business history.",
  })
  deactivate(
    @Param("id", new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.deactivate(id, user!);
  }

  @Post("v1/lots/:id/publish")
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Publish a lot",
    description: "Requires complete lot information and a valid closing time.",
  })
  publish(
    @Param("id", new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.publish(id, user!);
  }

  @Post("v1/lots/:id/withdraw")
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Withdraw an unstarted lot",
    description: "Lot data and history are retained.",
  })
  withdraw(
    @Param("id", new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.withdraw(id, user!);
  }
}
