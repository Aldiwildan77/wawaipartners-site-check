#!/usr/bin/env node

/**
 * Asset Generator Script
 * Generates all required favicon and social media images from SVG sources
 *
 * Usage:
 *   node scripts/generate-assets.js
 *
 * Requirements:
 *   npm install sharp svg2img
 */

import sharp from 'sharp';
import toIco from 'to-ico';
import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const publicDir = join(__dirname, '..', 'public');

// Determine favicon source: use logo.png as primary source
const faviconSource = 'logo.png';
const faviconFallback = 'logo.svg';

const assets = [
  // Favicons (will use favicon-original.png or logo.svg)
  { input: faviconSource, fallback: faviconFallback, output: 'favicon-16x16.png', width: 16, height: 16 },
  { input: faviconSource, fallback: faviconFallback, output: 'favicon-32x32.png', width: 32, height: 32 },
  { input: faviconSource, fallback: faviconFallback, output: 'apple-touch-icon.png', width: 180, height: 180 },
  { input: faviconSource, fallback: faviconFallback, output: 'android-chrome-192x192.png', width: 192, height: 192 },
  { input: faviconSource, fallback: faviconFallback, output: 'android-chrome-512x512.png', width: 512, height: 512 },

  // Social media images
  { input: 'og-image.svg', output: 'og-image.png', width: 1200, height: 630 },
  { input: 'og-image.svg', output: 'twitter-image.png', width: 1200, height: 600 },
];

async function generateAssets() {
  console.log('🎨 Generating assets...\n');

  for (const asset of assets) {
    try {
      let inputPath = join(publicDir, asset.input);
      const outputPath = join(publicDir, asset.output);

      // Check if input file exists, fallback if needed
      try {
        await fs.access(inputPath);
      } catch {
        if (asset.fallback) {
          inputPath = join(publicDir, asset.fallback);
          try {
            await fs.access(inputPath);
            console.log(`⚠️  Using fallback ${asset.fallback} for ${asset.output}`);
          } catch {
            console.log(`⚠️  Skipping ${asset.output} - neither ${asset.input} nor ${asset.fallback} found`);
            continue;
          }
        } else {
          console.log(`⚠️  Skipping ${asset.output} - ${asset.input} not found`);
          continue;
        }
      }

      // Read source and convert to PNG
      await sharp(inputPath)
        .resize(asset.width, asset.height, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png()
        .toFile(outputPath);

      console.log(`✅ Generated ${asset.output} (${asset.width}x${asset.height})`);
    } catch (error) {
      console.error(`❌ Error generating ${asset.output}:`, error.message);
    }
  }

  // Generate favicon.ico from multiple PNG sizes
  try {
    const favicon16Path = join(publicDir, 'favicon-16x16.png');
    const favicon32Path = join(publicDir, 'favicon-32x32.png');
    const faviconIcoPath = join(publicDir, 'favicon.ico');

    // Read both PNG files
    const [png16, png32] = await Promise.all([
      fs.readFile(favicon16Path),
      fs.readFile(favicon32Path)
    ]);

    // Create multi-resolution ICO file
    const icoBuffer = await toIco([png16, png32]);
    await fs.writeFile(faviconIcoPath, icoBuffer);

    console.log('\n✅ Generated favicon.ico (16x16 + 32x32 multi-resolution)');
  } catch (error) {
    console.error('❌ Error generating favicon.ico:', error.message);
  }

  console.log('\n🎉 Asset generation complete!');
  console.log('\n📝 Next steps:');
  console.log('  1. Review generated images in /public/');
  console.log('  2. Replace placeholder SVGs with your actual brand assets');
  console.log('  3. Re-run this script to regenerate PNGs');
  console.log('  4. Test social previews:');
  console.log('     - https://developers.facebook.com/tools/debug/');
  console.log('     - https://cards-dev.twitter.com/validator');
}

// Run the generator
generateAssets().catch(console.error);
