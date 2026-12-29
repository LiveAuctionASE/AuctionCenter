import { ApiException } from './api.exception';

export function notFound(resource: string): never {
  throw new ApiException(
    404,
    `${resource.toUpperCase()}_NOT_FOUND`,
    `${resource} was not found`,
  );
}

export function conflict(message: string, code = 'INVALID_TRANSITION'): never {
  throw new ApiException(409, code, message);
}

export function mapDatabaseError(error: unknown): never {
  const code = (error as { code?: string })?.code;
  if (code === '23505')
    conflict(
      'A record with the same unique value already exists',
      'DUPLICATE_RECORD',
    );
  if (code === '23503')
    conflict(
      'The referenced record does not exist',
      'RELATED_RECORD_NOT_FOUND',
    );
  throw error;
}
