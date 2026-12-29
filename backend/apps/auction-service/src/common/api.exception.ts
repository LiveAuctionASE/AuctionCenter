import { HttpException } from '@nestjs/common';

export class ApiException extends HttpException {
  constructor(
    status: number,
    code: string,
    message: string,
    errors?: { field: string; message: string }[],
  ) {
    super(
      {
        statusCode: status,
        code,
        message,
        ...(errors?.length ? { errors } : {}),
      },
      status,
    );
  }
}
