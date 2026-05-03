import fs from 'fs';
import path from 'path';

async function main() {
  const targetsRaw = fs.readFileSync('samsung-targets.json', 'utf8');
  const targets = JSON.parse(targetsRaw).slugs;
  
  const manifestRaw = fs.readFileSync('.cache/gsmarena/samsung/samsung-device-manifest.json', 'utf8');
  const manifest = JSON.parse(manifestRaw).devices;
  
  const bySlug = new Map(manifest.map(d => [`${d.slugBase}-${d.gsmaId}`, d]));
  
  const detailsDir = '.cache/gsmarena/samsung/details';
  fs.mkdirSync(detailsDir, { recursive: true });
  
  for (let i = 0; i < targets.length; i++) {
    const slug = targets[i];
    const device = bySlug.get(slug);
    if (!device) {
      console.log('Not found in manifest:', slug);
      continue;
    }
    
    // gsmaId matching
    const outPath = path.join(detailsDir, `${slug}.html`);
    if (fs.existsSync(outPath)) {
      console.log(`[${i+1}/${targets.length}] Skipping ${slug}, exists`);
      continue;
    }
    
    console.log(`[${i+1}/${targets.length}] Fetching ${slug} from ${device.deviceUrl}`);
    const res = await fetch(device.deviceUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    const html = await res.text();
    fs.writeFileSync(outPath, html);
    
    // Slight delay to be polite
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('Done!');
}

main().catch(console.error);
