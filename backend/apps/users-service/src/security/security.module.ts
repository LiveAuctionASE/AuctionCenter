import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { SignOptions } from 'jsonwebtoken';
import { AuthConfig } from './auth.config';
import { CookiesService } from './cookies.service';
import { JwtTokenService } from './jwt-token.service';
import { PasswordService } from './password.service';
import { RateLimitService } from './rate-limit.service';

@Global()
@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
        const expiresIn = (config.get<string>('JWT_ACCESS_EXPIRES_IN') ??
          '15m') as SignOptions['expiresIn'];
        const issuer = config.get<string>('JWT_ISSUER') ?? 'livebid-auth';
        const audience = config.get<string>('JWT_AUDIENCE') ?? 'livebid-api';
        return {
          secret,
          signOptions: {
            expiresIn,
            issuer,
            audience,
            algorithm: 'HS256' as const,
          },
          verifyOptions: {
            issuer,
            audience,
            algorithms: ['HS256' as const],
          },
        };
      },
    }),
  ],
  providers: [
    AuthConfig,
    PasswordService,
    JwtTokenService,
    CookiesService,
    RateLimitService,
  ],
  exports: [
    AuthConfig,
    PasswordService,
    JwtTokenService,
    CookiesService,
    RateLimitService,
    JwtModule,
  ],
})
export class SecurityModule {}
