import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const iconSource = fileURLToPath(new URL('../public/icon-source.svg', import.meta.url));
const source = await readFile(iconSource);

const outputs = [
  ['../public/pwa-192x192.png', 192],
  ['../public/pwa-512x512.png', 512],
  ['../public/apple-touch-icon.png', 180],
];

for (const [relativePath, size] of outputs) {
  const output = fileURLToPath(new URL(relativePath, import.meta.url));
  await sharp(source).resize(size, size).png().toFile(output);
}

const maskableBuffer = await sharp({
  create: {
    width: 512,
    height: 512,
    channels: 4,
    background: '#171b13',
  },
})
  .composite([
    {
      input: await sharp(source).resize(360, 360).png().toBuffer(),
      gravity: 'center',
    },
  ])
  .png()
  .toBuffer();

await writeFile(
  fileURLToPath(new URL('../public/maskable-512x512.png', import.meta.url)),
  maskableBuffer,
);
console.log('Generated PWA icons.');
