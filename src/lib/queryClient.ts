import { QueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/utils/api';

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 429]);

function getErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const err = error as ApiError & { response?: { status?: number } };
  return err.status ?? err.response?.status;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry(failureCount, error) {
        const status = getErrorStatus(error);
        if (status !== undefined && NON_RETRYABLE_STATUSES.has(status)) {
          return false;
        }
        return failureCount < 1;
      }
    }
  }
});
