import { HttpException } from '@nestjs/common';

export type FieldError = {
  field: string;
  message: string;
};

export class ApiException extends HttpException {
  constructor(
    status: number,
    code: string,
    message: string,
    errors?: FieldError[],
  ) {
    super(
      {
        statusCode: status,
        code,
        message,
        ...(errors && errors.length > 0 ? { errors } : {}),
      },
      status,
    );
  }
}
