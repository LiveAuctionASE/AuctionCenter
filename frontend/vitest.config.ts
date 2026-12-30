import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'jsdom',
    clearMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts'],
      reporter: ['text', 'html', 'lcov'],
      // Browser coverage is separate; enforce the tested access/transport rules.
      thresholds: Object.fromEntries(
        [
          'src/utils/validation.ts',
          'src/utils/access.ts',
          'src/utils/bidding.ts',
          'src/utils/lotForm.ts',
          'src/utils/auctionForm.ts',
          'src/utils/localTime.ts',
          'src/utils/catalogSearch.ts',
          'src/utils/lifecycle.ts',
          'src/utils/format.ts',
          'src/utils/closingSchedule.ts',
          'src/utils/publication.ts',
          'src/demo/managementRoutes.ts',
          'src/demo/catalogSearch.ts',
          'src/utils/lotPhotos.ts',
          'src/services/apiClient.ts',
          'src/services/sessionSync.ts',
          'src/services/authService.ts',
        ].map((path) => [
          path,
          { lines: 80, statements: 80, functions: 80, branches: 80 },
        ]),
      ),
    },
  },
});
