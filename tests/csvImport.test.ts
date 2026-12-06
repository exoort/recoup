import { describe, expect, it } from 'vitest';
import { mergeTrades, parseCsvImport } from '../src/domain/csvImport';

const orderHistory = `Time,Pair,Type,Side,Order Price,Order Amount,Avg Price,Executed,Status
2025-01-12 10:30:00,BTCUSDT,Limit,BUY,42000,0.5,41500,0.5,Filled
2025-01-13 08:05:00,ETHUSDT,Market,SELL,2200,2,2195,2,Filled
2025-01-14 09:00:00,SOLUSDT,Limit,BUY,95,10,95,0,Canceled
2025-01-15 12:00:00,ETHBTC,Limit,BUY,0.04,2,0.04,2,Filled
`;

const tradeHistory = `Date(UTC),Pair,Side,Price,Amount,Total,Fee,Fee Coin
2025-02-01 09:00:00,ETHUSDT,BUY,2000,3,6000,0.003,ETH
2025-02-02 10:15:00,BTCUSDT,SELL,44000,0.1,4400,2.2,USDT
`;

const russianOrderHistory = `№ ордера,Время,Пара,Сторона,Цена,Исполнено,Сумма,Комиссия,Пара для конвертации AOR,Коэффициент конвертации AOR
1001,2025-03-12 10:30:00,BTCUSDT,Покупка,41500,0.12,4980,0.00012BTC,,
1002,2025-03-13 08:05:00,ETHUSDT,Продажа,2200,2,4400,2.2USDT,,
`;

const ukrainianOrderHistory = `№ ордера,Час,Пара,Сторона,Ціна,Виконано,Сума,Комісія,Пара для конвертації AOR,Коефіцієнт конвертації AOR
2001,2025-04-01 08:00:00,ETHUSDT,Купівля,2000,1.5,3000,0.0015ETH,,
2002,2025-04-02 09:00:00,ETHUSDT,Продаж,2100,0.5,1050,1.05USDT,,
`;

describe('parseCsvImport', () => {
  it('parses Binance order history and only keeps completed orders', () => {
    const result = parseCsvImport(orderHistory, 'orders.csv');

    expect(result.summary.format).toBe('Binance order history');
    expect(result.summary.totalRows).toBe(4);
    expect(result.summary.acceptedRows).toBe(2);
    expect(result.summary.skippedRows).toBe(2);
    expect(result.summary.buyRows).toBe(1);
    expect(result.summary.sellRows).toBe(1);
    expect(result.summary.markets).toEqual(['BTCUSDT', 'ETHUSDT']);
    expect(result.summary.warnings.join(' ')).toMatch(/canceled/i);
    expect(result.summary.warnings.join(' ')).toMatch(/ETHBTC/i);

    const [btc, eth] = result.trades;
    expect(btc).toMatchObject({
      symbol: 'BTCUSDT',
      baseAsset: 'BTC',
      quoteAsset: 'USDT',
      side: 'BUY',
      price: 41500,
      quantity: 0.5,
      total: 20750,
      fee: 0,
    });
    expect(btc.tradedAt).toBe(Date.UTC(2025, 0, 12, 10, 30));
    expect(eth.side).toBe('SELL');
    expect(eth.total).toBe(4390);
  });

  it('parses the current Binance trade history layout with asset suffixes', () => {
    const result = parseCsvImport(
      `Date(UTC),Pair,Side,Price,Executed,Amount,Fee
2026-03-15 00:03:12,ETHUSDT,BUY,2400.00,0.10000000ETH,240.00000000USDT,0.00010000ETH
2026-03-16 12:00:00,ETHUSDT,SELL,2500.00,0.05000000ETH,125.00000000USDT,0.12500000USDT
`,
      'current-trade-history.csv',
    );

    expect(result.summary.format).toBe('Binance trade history');
    expect(result.summary.acceptedRows).toBe(2);
    expect(result.trades[0]).toMatchObject({
      side: 'BUY',
      price: 2400,
      quantity: 0.1,
      total: 240,
      fee: 0.0001,
      feeCoin: 'ETH',
      sourceType: 'trade-history',
    });
    expect(result.trades[1]).toMatchObject({
      side: 'SELL',
      price: 2500,
      quantity: 0.05,
      total: 125,
      fee: 0.125,
      feeCoin: 'USDT',
    });
  });

  it('filters non-completed orders when the header is named Order Status', () => {
    const result = parseCsvImport(
      `Order Number,Time,Pair,Type,Side,Order Price,Order Amount,Avg Price,Executed,Order Status
1001,2026-03-15 00:03:12,ETHUSDT,Limit,BUY,2400,0.1,2400,0.1,Filled
1002,2026-03-15 00:04:12,ETHUSDT,Limit,BUY,2400,0.1,2400,0.1,Canceled
`,
      'order-status.csv',
    );

    expect(result.summary.acceptedRows).toBe(1);
    expect(result.summary.warnings.join(' ')).toMatch(/canceled/i);
    expect(result.summary.warnings.join(' ')).toMatch(/non-completed/i);
  });

  it('parses Binance trade history including base-asset fees', () => {
    const result = parseCsvImport(tradeHistory, 'trades.csv');

    expect(result.summary.format).toBe('Binance trade history');
    expect(result.summary.acceptedRows).toBe(2);
    expect(result.trades[0]).toMatchObject({
      side: 'BUY',
      quantity: 3,
      fee: 0.003,
      feeCoin: 'ETH',
      total: 6000,
    });
    expect(result.trades[1]).toMatchObject({
      side: 'SELL',
      fee: 2.2,
      feeCoin: 'USDT',
    });
  });

  it('is deterministic for deduplication across repeated imports', () => {
    const first = parseCsvImport(tradeHistory, 'first.csv');
    const second = parseCsvImport(tradeHistory, 'second.csv');

    expect(first.trades.map((trade) => trade.id)).toEqual(
      second.trades.map((trade) => trade.id),
    );

    const merged = mergeTrades(first.trades, second.trades);
    expect(merged.trades).toHaveLength(2);
    expect(merged.added).toBe(0);
    expect(merged.duplicates).toBe(2);
  });

  it('parses quoted thousands separators and derives a missing total', () => {
    const result = parseCsvImport(
      `Date(UTC),Pair,Side,Price,Amount,Fee,Fee Coin
2025-02-01 09:00:00,BTCUSDT,BUY,"40,000.50","0.125",0,BNB
`,
      'quoted.csv',
    );

    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].price).toBe(40000.5);
    expect(result.trades[0].quantity).toBe(0.125);
    expect(result.trades[0].total).toBe(5000.0625);
  });

  it('preserves genuinely identical fills but deduplicates a repeated import', () => {
    const csv = `Date(UTC),Pair,Side,Price,Amount,Total,Fee,Fee Coin
2025-02-01 09:00:00,BTCUSDT,BUY,40000,0.1,4000,0,BNB
2025-02-01 09:00:00,BTCUSDT,BUY,40000,0.1,4000,0,BNB
`;

    const first = parseCsvImport(csv, 'first.csv');
    const second = parseCsvImport(csv, 'second.csv');

    expect(first.trades).toHaveLength(2);
    expect(first.trades[0].id).not.toBe(first.trades[1].id);
    expect(first.trades.map((trade) => trade.id)).toEqual(
      second.trades.map((trade) => trade.id),
    );
    expect(mergeTrades(first.trades, second.trades).duplicates).toBe(2);
  });

  it('parses USDC-quoted trades alongside USDT trades', () => {
    const result = parseCsvImport(
      `Date(UTC),Pair,Side,Price,Executed,Amount,Fee
2026-03-15 00:03:12,ETHUSDC,BUY,2400.00,0.10000000ETH,240.00000000USDC,0.00010000ETH
2026-03-16 12:00:00,BTCUSDT,SELL,44000.00,0.01000000BTC,440.00000000USDT,0.44USDT
`,
      'mixed-stablecoins.csv',
    );

    expect(result.summary.acceptedRows).toBe(2);
    expect(result.summary.markets).toEqual(['BTCUSDT', 'ETHUSDC']);
    expect(result.trades[0]).toMatchObject({
      symbol: 'ETHUSDC',
      baseAsset: 'ETH',
      quoteAsset: 'USDC',
      side: 'BUY',
      price: 2400,
      quantity: 0.1,
      total: 240,
      fee: 0.0001,
      feeCoin: 'ETH',
    });
    expect(result.trades[1]).toMatchObject({
      symbol: 'BTCUSDT',
      quoteAsset: 'USDT',
      side: 'SELL',
      total: 440,
      fee: 0.44,
      feeCoin: 'USDT',
    });
  });

  it('reports quotes other than USDT or USDC instead of silently mixing them', () => {
    const result = parseCsvImport(
      `Date(UTC),Pair,Side,Price,Amount,Total,Fee,Fee Coin
2025-02-01 09:00:00,ETHBTC,BUY,0.04,2,0.08,0,
`,
      'ethbtc.csv',
    );

    expect(result.trades).toHaveLength(0);
    expect(result.summary.warnings.join(' ')).toMatch(/USDT or USDC/i);
  });

  it('parses Binance order history with Russian columns and sides', () => {
    const result = parseCsvImport(russianOrderHistory, 'история-ордеров.csv');

    expect(result.summary.format).toBe('Binance order history');
    expect(result.summary.acceptedRows).toBe(2);
    expect(result.summary.buyRows).toBe(1);
    expect(result.summary.sellRows).toBe(1);
    expect(result.summary.markets).toEqual(['BTCUSDT', 'ETHUSDT']);
    expect(result.trades[0]).toMatchObject({
      orderId: '1001',
      symbol: 'BTCUSDT',
      baseAsset: 'BTC',
      quoteAsset: 'USDT',
      side: 'BUY',
      price: 41500,
      quantity: 0.12,
      total: 4980,
      fee: 0.00012,
      feeCoin: 'BTC',
      sourceType: 'order-history',
    });
    expect(result.trades[0].tradedAt).toBe(Date.UTC(2025, 2, 12, 10, 30));
    expect(result.trades[1]).toMatchObject({
      orderId: '1002',
      symbol: 'ETHUSDT',
      side: 'SELL',
      price: 2200,
      quantity: 2,
      total: 4400,
      fee: 2.2,
      feeCoin: 'USDT',
    });
  });

  it('parses Binance order history with Ukrainian columns and sides', () => {
    const result = parseCsvImport(ukrainianOrderHistory, 'історія-ордерів.csv');

    expect(result.summary.format).toBe('Binance order history');
    expect(result.summary.acceptedRows).toBe(2);
    expect(result.summary.buyRows).toBe(1);
    expect(result.summary.sellRows).toBe(1);
    expect(result.trades[0]).toMatchObject({
      orderId: '2001',
      symbol: 'ETHUSDT',
      side: 'BUY',
      price: 2000,
      quantity: 1.5,
      total: 3000,
      fee: 0.0015,
      feeCoin: 'ETH',
    });
    expect(result.trades[0].tradedAt).toBe(Date.UTC(2025, 3, 1, 8, 0));
    expect(result.trades[1]).toMatchObject({
      orderId: '2002',
      side: 'SELL',
      price: 2100,
      quantity: 0.5,
      total: 1050,
      fee: 1.05,
      feeCoin: 'USDT',
    });
  });

  it('recognizes localized order statuses in Russian', () => {
    const result = parseCsvImport(
      `Номер ордера,Время,Пара,Тип,Сторона,Цена ордера,Количество ордера,Средняя цена,Исполнено,Статус
3001,2025-05-01 10:00:00,BTCUSDT,Лимит,Покупка,40000,0.1,39900,0.1,Выполнен
3002,2025-05-02 10:00:00,BTCUSDT,Лимит,Покупка,40000,0.1,39900,0.1,Отменён
3003,2025-05-03 10:00:00,ETHUSDT,Лимит,Покупка,2000,1,1990,1,Частично выполнен
`,
      'ru-statuses.csv',
    );

    expect(result.summary.format).toBe('Binance order history');
    expect(result.summary.acceptedRows).toBe(1);
    expect(result.trades[0]).toMatchObject({
      orderId: '3001',
      side: 'BUY',
      price: 39900,
      quantity: 0.1,
    });
    const warnings = result.summary.warnings.join(' ');
    expect(warnings).toMatch(/canceled/i);
    expect(warnings).toMatch(/partially filled/i);
  });

  it('recognizes localized order statuses in Ukrainian', () => {
    const result = parseCsvImport(
      `Номер ордера,Час,Пара,Тип,Сторона,Ціна ордера,Кількість ордера,Середня ціна,Виконано,Статус
4001,2025-06-01 10:00:00,BTCUSDT,Ліміт,Купівля,40000,0.1,39900,0.1,Виконано
4002,2025-06-02 10:00:00,BTCUSDT,Ліміт,Купівля,40000,0.1,39900,0.1,Скасовано
`,
      'uk-statuses.csv',
    );

    expect(result.summary.acceptedRows).toBe(1);
    expect(result.trades[0]).toMatchObject({
      orderId: '4001',
      side: 'BUY',
      price: 39900,
    });
    expect(result.summary.warnings.join(' ')).toMatch(/canceled/i);
  });

  it('rejects a file without the required order columns', () => {
    expect(() => parseCsvImport('foo,bar\n1,2\n', 'bad.csv')).toThrow(
      /could not find/i,
    );
  });
});
