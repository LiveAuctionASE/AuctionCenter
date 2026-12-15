import { unversionedApiAlias } from './api-alias';

describe('unversionedApiAlias', () => {
  it('maps the web client path onto the controller path', () => {
    expect(unversionedApiAlias('/api/auth/login')).toBe('/api/v1/auth/login');
  });

  it('leaves an already versioned path unchanged', () => {
    expect(unversionedApiAlias('/api/v1/auth/login?next=1')).toBe(
      '/api/v1/auth/login?next=1',
    );
  });

  it('leaves health and swagger unchanged', () => {
    expect(unversionedApiAlias('/api/health')).toBe('/api/health');
    expect(unversionedApiAlias('/api/docs-json')).toBe('/api/docs-json');
  });
});
