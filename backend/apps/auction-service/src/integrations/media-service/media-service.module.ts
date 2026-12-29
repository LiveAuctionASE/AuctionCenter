import { Module } from '@nestjs/common';
import { MediaServiceClient } from '../media-service.client';

@Module({ providers: [MediaServiceClient], exports: [MediaServiceClient] })
export class MediaServiceIntegrationModule {}
