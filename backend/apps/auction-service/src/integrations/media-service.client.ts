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
      // This contract is planned for GET /api/media/:id. The current Media
      // Service does not expose it, so a not-found route is reported as an
      // unavailable validation integration, not as evidence of invalid media.
      const response = await fetch(
        `${this.baseUrl}/api/media/${encodeURIComponent(mediaId)}`,
        {
          method: 'GET',
          headers: { authorization },
          signal: AbortSignal.timeout(this.timeoutMs),
        },
      );
      if (response.status === 404) {
        throw new ApiException(
          422,
          'MEDIA_NOT_FOUND',
          'Media reference was not found or cannot be used by this user',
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
      const body = (await response.json()) as { id?: string };
      if (body.id !== mediaId)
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
