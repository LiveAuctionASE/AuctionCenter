import { ApiException } from '../common/api.exception';
import { assertLastAdminPreserved } from './last-admin';

describe('last active administrator protection', () => {
  it('rejects removal or disablement of the only active administrator', () => {
    expect(() =>
      assertLastAdminPreserved({
        currentlyActiveAdmin: true,
        willRemainActiveAdmin: false,
        otherActiveAdminCount: 0,
      }),
    ).toThrow(ApiException);
  });

  it('allows the change when another active administrator remains', () => {
    expect(() =>
      assertLastAdminPreserved({
        currentlyActiveAdmin: true,
        willRemainActiveAdmin: false,
        otherActiveAdminCount: 1,
      }),
    ).not.toThrow();
  });

  it('allows an administrator to keep the admin role', () => {
    expect(() =>
      assertLastAdminPreserved({
        currentlyActiveAdmin: true,
        willRemainActiveAdmin: true,
        otherActiveAdminCount: 0,
      }),
    ).not.toThrow();
  });
});
