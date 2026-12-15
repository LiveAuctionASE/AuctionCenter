import { ApiException } from '../common/api.exception';

export function assertLastAdminPreserved(input: {
  currentlyActiveAdmin: boolean;
  willRemainActiveAdmin: boolean;
  otherActiveAdminCount: number;
}): void {
  if (
    input.currentlyActiveAdmin &&
    !input.willRemainActiveAdmin &&
    input.otherActiveAdminCount === 0
  ) {
    throw new ApiException(
      409,
      'LAST_ADMIN',
      'At least one active administrator must remain',
    );
  }
}
