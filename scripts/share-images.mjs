// Makes the 1200 x 630 JPEG share images in public/og from the bundled WebP photos.
// Run by hand when public/images changes: node scripts/share-images.mjs
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
mkdirSync('public/og', { recursive: true });
for (const f of readdirSync('public/images').filter((f) => /^(?!home-|service-).*(?<!-sm|-md)\.webp$/.test(f)))
  await sharp('public/images/' + f).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 70, mozjpeg: true }).toFile('public/og/' + f.replace('.webp', '.jpg'));
