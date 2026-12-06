interface AssetMetadata {
  name: string;
  glyph: string;
  color: string;
  tint: string;
}

const ASSETS: Record<string, AssetMetadata> = {
  BTC: { name: 'Bitcoin', glyph: '₿', color: '#e98a13', tint: '#fff1d6' },
  ETH: { name: 'Ethereum', glyph: 'Ξ', color: '#5b72d9', tint: '#e9edff' },
  SOL: { name: 'Solana', glyph: 'S', color: '#099b75', tint: '#dcf8ed' },
  BNB: { name: 'BNB', glyph: 'B', color: '#c99708', tint: '#fff6d6' },
  XRP: { name: 'XRP', glyph: 'X', color: '#252b31', tint: '#e9ecec' },
  ADA: { name: 'Cardano', glyph: 'A', color: '#2158c9', tint: '#e5edff' },
  DOGE: { name: 'Dogecoin', glyph: 'Ð', color: '#a48722', tint: '#f8f0ce' },
  AVAX: { name: 'Avalanche', glyph: 'A', color: '#d93b45', tint: '#ffe8e8' },
  LINK: { name: 'Chainlink', glyph: 'L', color: '#3763bf', tint: '#e8efff' },
  DOT: { name: 'Polkadot', glyph: 'D', color: '#b42d72', tint: '#fbe7f2' },
  TON: { name: 'Toncoin', glyph: 'T', color: '#1977a8', tint: '#e1f4fb' },
  LTC: { name: 'Litecoin', glyph: 'Ł', color: '#60708a', tint: '#edf0f5' },
  TRX: { name: 'TRON', glyph: 'T', color: '#b13337', tint: '#ffe8e8' },
  SUI: { name: 'Sui', glyph: 'S', color: '#3c74c3', tint: '#e5f1ff' },
  NEAR: { name: 'NEAR', glyph: 'N', color: '#202521', tint: '#e9ece8' },
  PEPE: { name: 'Pepe', glyph: 'P', color: '#4c7b35', tint: '#e8f4df' },
  SHIB: { name: 'Shiba Inu', glyph: 'S', color: '#be5326', tint: '#ffeadf' },
  MATIC: { name: 'Polygon', glyph: 'M', color: '#7145c7', tint: '#eee8fb' },
  POL: { name: 'Polygon', glyph: 'P', color: '#7145c7', tint: '#eee8fb' },
};

const FALLBACK_COLORS = [
  { color: '#49634d', tint: '#e8f0e6' },
  { color: '#89632d', tint: '#f6eddc' },
  { color: '#5b548f', tint: '#efecfa' },
  { color: '#7b4e4c', tint: '#f8e9e7' },
  { color: '#2f6d72', tint: '#e2f2f3' },
] as const;

function fallbackFor(asset: string): AssetMetadata {
  const index = Array.from(asset).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const palette = FALLBACK_COLORS[index % FALLBACK_COLORS.length];
  return {
    name: asset,
    glyph: asset.slice(0, 1),
    color: palette.color,
    tint: palette.tint,
  };
}

export function getAssetMetadata(asset: string): AssetMetadata {
  return ASSETS[asset.toUpperCase()] ?? fallbackFor(asset.toUpperCase());
}
