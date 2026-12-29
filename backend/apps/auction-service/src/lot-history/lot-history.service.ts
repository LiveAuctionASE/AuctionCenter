import { Injectable } from "@nestjs/common";
import { paginated } from "../common/pagination";
import { notFound } from "../common/errors";
import { LotsRepository } from "../lots/lots.repository";
import { LotHistoryRepository } from "./lot-history.repository";
import type { LotHistoryListResponseDto } from "./dto/lot-history.dto";

@Injectable()
export class LotHistoryService {
  constructor(
    private readonly lots: LotsRepository,
    private readonly history: LotHistoryRepository,
  ) {}

  async list(
    lotId: string,
    page: number,
    limit: number,
  ): Promise<LotHistoryListResponseDto> {
    if (!(await this.lots.findAnyById(lotId))) notFound("lot");
    const result = await this.history.list(lotId, page, limit);
    return paginated(
      result.rows.map((row) => ({
        id: String(row.id),
        lotId: String(row.lot_id),
        changedBy: String(row.changed_by),
        changeType: String(row.change_type),
        oldValues: row.old_values,
        newValues: row.new_values,
        changeReason:
          row.change_reason == null ? null : String(row.change_reason),
        changedAt:
          row.changed_at instanceof Date
            ? row.changed_at.toISOString()
            : String(row.changed_at),
        attributes: row.attributes ?? {},
      })),
      result.total,
      page,
      limit,
    );
  }
}
