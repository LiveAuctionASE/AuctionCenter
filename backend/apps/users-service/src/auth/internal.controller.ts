import { Body, Controller, Post, UseInterceptors } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { NoStoreInterceptor } from './no-store.interceptor';
import { Public, SkipCsrf } from './decorators';
import { validateTokenBodySchema } from './dto/schemas';
import { AuthService } from './auth.service';

@ApiExcludeController()
@UseInterceptors(NoStoreInterceptor)
@Controller('v1/internal')
export class InternalController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @SkipCsrf()
  @Post('sessions/validate')
  validate(
    @Body({ schema: validateTokenBodySchema }) body: { accessToken: string },
  ) {
    return this.auth.validateAccessToken(body.accessToken);
  }
}
