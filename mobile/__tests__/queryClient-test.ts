import { createQueryClient, STALE_TIME_MS } from '@/api/queryClient';

describe('createQueryClient', () => {
  it('keeps fetched data fresh so reopening a screen does not refetch', () => {
    const client = createQueryClient();
    expect(client.getDefaultOptions().queries?.staleTime).toBe(STALE_TIME_MS);
    expect(STALE_TIME_MS).toBeGreaterThan(0);
  });

  it('serves cached data without fetching again while fresh', async () => {
    const client = createQueryClient();
    const queryFn = jest.fn().mockResolvedValue(['task']);
    await client.fetchQuery({ queryKey: ['tasks'], queryFn });
    await client.fetchQuery({ queryKey: ['tasks'], queryFn });
    expect(queryFn).toHaveBeenCalledTimes(1);
    client.clear();
  });
});
