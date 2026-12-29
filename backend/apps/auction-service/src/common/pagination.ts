import type { PaginationMetadataDto } from './dto/pagination.dto';

export function paginated<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
) {
  const pagination: PaginationMetadataDto = {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
  return { data, pagination };
}
