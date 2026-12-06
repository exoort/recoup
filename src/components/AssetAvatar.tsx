import { getAssetMetadata } from '../lib/assets';

interface AssetAvatarProps {
  asset: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AssetAvatar({ asset, size = 'md' }: AssetAvatarProps) {
  const metadata = getAssetMetadata(asset);

  return (
    <span
      className={`asset-avatar asset-avatar--${size}`}
      style={{ color: metadata.color, backgroundColor: metadata.tint }}
      aria-hidden="true"
    >
      {metadata.glyph}
    </span>
  );
}
