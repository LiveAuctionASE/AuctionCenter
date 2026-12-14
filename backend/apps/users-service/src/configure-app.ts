import { INestApplication } from '@nestjs/common';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import cookieParser from 'cookie-parser';
import { ApiException } from './common/api.exception';
import { useUnversionedApiAlias } from './api-alias';

export function configureApp(app: INestApplication): void {
  app.use(cookieParser());
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.setGlobalPrefix('api');
  useUnversionedApiAlias(app);
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      errorHttpStatusCode: 422,
      exceptionFactory: (issues: readonly StandardSchemaV1.Issue[]) =>
        new ApiException(
          422,
          'VALIDATION_ERROR',
          'Validation failed',
          issues.map((issue) => ({
            field: issue.path?.map(String).join('.') || 'body',
            message: issue.message,
          })),
        ),
    }),
  );
}
