import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchBinancePrices } from '../src/lib/market';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fetchBinancePrices', () => {
  it('keeps valid prices when one symbol is rejected by Binance', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = new URL(typeof input === 'string' ? input : input.toString());
        const symbols = JSON.parse(url.searchParams.get('symbols') ?? '[]') as string[];

        if (symbols.includes('FAKEUSDT')) {
          return new Response(
            JSON.stringify({ code: -1121, msg: 'Invalid symbol.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response(
          JSON.stringify(
            symbols.map((symbol) => ({
              symbol,
              price: symbol === 'BTCUSDT' ? '46000.25' : '1450.10',
            })),
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const result = await fetchBinancePrices(['BTCUSDT', 'FAKEUSDT']);

    expect(result.prices).toEqual({ BTCUSDT: 46000.25 });
    expect(result.updatedAt).toBeGreaterThan(0);
  });

  it('honors an already-aborted caller signal', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      fetchBinancePrices(['BTCUSDT'], { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
