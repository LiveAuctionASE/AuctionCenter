import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiException } from '../common/api.exception';

@Injectable()
export class MediaServiceClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.baseUrl = (
      config.get<string>('MEDIA_SERVICE_URL') ?? 'http://127.0.0.1:3002'
    ).replace(/\/$/, '');
    this.timeoutMs = Number(
      config.get<string>('MEDIA_SERVICE_TIMEOUT_MS') ?? 5000,
    );
  }

  async assertExists(mediaId: string, authorization: string): Promise<void> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/media/${encodeURIComponent(mediaId)}/validation`,
        {
          method: 'GET',
          headers: { authorization },
          signal: AbortSignal.timeout(this.timeoutMs),
        },
      );
      if (response.status === 404) {
        const body = await readJson(response);
        if (hasMediaNotFoundCode(body)) {
          throw new ApiException(
            422,
            'MEDIA_NOT_FOUND',
            'Media reference was not found or cannot be used by this user',
          );
        }
        throw new ApiException(
          503,
          'MEDIA_VALIDATION_UNAVAILABLE',
          'Media Service does not expose the media validation endpoint required to attach files',
        );
      }
      if (response.status === 405) {
        throw new ApiException(
          503,
          'MEDIA_VALIDATION_UNAVAILABLE',
          'Media Service does not expose the media validation endpoint required to attach files',
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new ApiException(
          503,
          'MEDIA_VALIDATION_UNAVAILABLE',
          'Media Service access validation is not configured for Auction Service',
        );
      }
      if (!response.ok)
        throw new ApiException(
          503,
          'MEDIA_SERVICE_UNAVAILABLE',
          'Media Service could not validate the media reference',
        );
      const body = await readJson(response);
      if (!isRecord(body) || body.id !== mediaId)
        throw new ApiException(
          422,
          'MEDIA_NOT_FOUND',
          'Media reference was not found',
        );
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        503,
        'MEDIA_SERVICE_UNAVAILABLE',
        'Media Service could not validate the media reference',
      );
    }
  }
}

async function readJson(response: globalThis.Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function hasMediaNotFoundCode(body: unknown): boolean {
  if (!isRecord(body) || !isRecord(body.detail)) return false;
  return body.detail.code === 'MEDIA_NOT_FOUND';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
