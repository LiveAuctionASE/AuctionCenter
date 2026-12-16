const useDemoApi =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true';
export const env = {
  apiBaseUrl:
    import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:3000/api',
  useDemoApi,
  useSampleAuctions:
    import.meta.env.DEV &&
    !useDemoApi &&
    import.meta.env.VITE_USE_SAMPLE_AUCTIONS === 'true',
};
