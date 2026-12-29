import { unversionedApiAlias } from './api-alias';

describe('unversionedApiAlias', () => {
  it('rewrites legacy auction routes to v1 while preserving the query', () => {
    expect(unversionedApiAlias('/api/auctions?page=2')).toBe(
      '/api/v1/auctions?page=2',
    );
  });

  it('leaves explicit versions, docs, and health routes unchanged', () => {
    expect(unversionedApiAlias('/api/v1/lots')).toBe('/api/v1/lots');
    expect(unversionedApiAlias('/api/docs')).toBe('/api/docs');
    expect(unversionedApiAlias('/api/health')).toBe('/api/health');
  });
});
