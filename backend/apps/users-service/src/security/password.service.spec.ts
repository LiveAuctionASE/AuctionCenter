import { ApiException } from '../common/api.exception';
import { PasswordService } from './password.service';
import type { AuthConfig } from './auth.config';

describe('PasswordService', () => {
  const service = new PasswordService({ passwordScryptN: 16384 } as AuthConfig);

  it('stores a salted hash that verifies only the original password', async () => {
    const first = await service.hash('SecurePassword123!');
    const second = await service.hash('SecurePassword123!');
    expect(first).not.toBe(second);
    expect(first).not.toContain('SecurePassword123!');
    expect(first.startsWith('scrypt$')).toBe(true);
    await expect(service.verify('SecurePassword123!', first)).resolves.toBe(
      true,
    );
    await expect(service.verify('OtherPassword123!', first)).resolves.toBe(
      false,
    );
  });

  it('rejects passwords outside the 8 to 128 character policy', async () => {
    await expect(service.hash('short')).rejects.toMatchObject({ status: 422 });
    await expect(service.hash('password123')).rejects.toMatchObject({
      status: 422,
    });
    await expect(service.hash('Password1')).rejects.toMatchObject({
      status: 422,
    });
    try {
      await service.hash('short');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiException);
    }
  });
});
