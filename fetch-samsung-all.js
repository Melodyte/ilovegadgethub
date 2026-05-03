import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { HttpsProxyAgent } from 'https-proxy-agent';

async function main() {
  const manifestRaw = fs.readFileSync('.cache/gsmarena/samsung/samsung-device-manifest.json', 'utf8');
  const manifest = JSON.parse(manifestRaw).devices;
  
  const detailsDir = '.cache/gsmarena/samsung/details';
  fs.mkdirSync(detailsDir, { recursive: true });
  
  console.log(`Analyzing manifest total: ${manifest.length}...`);

  const missing = [];
  for (const device of manifest) {
    const slug = `${device.slugBase}-${device.gsmaId}`;
    const outPath = path.join(detailsDir, `${slug}.html`);
    if (!fs.existsSync(outPath)) {
      missing.push({ device, slug, outPath });
    }
  }

  console.log(`Found ${missing.length} missing HTML files to fetch.`);
  if (missing.length === 0) {
    console.log('All files already exist!');
    return;
  }

  const batchSize = 10;
  let successCount = 0;

  for (let i = 0; i < missing.length; i++) {
    const item = missing[i];
    
    try {
        const agent = process.env.PROXY_URL ? new HttpsProxyAgent(process.env.PROXY_URL) : undefined;
        const res = await axios.get(item.device.deviceUrl, {
          httpsAgent: agent,
          proxy: false,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml',
          }
        });
        const html = res.data;
        fs.writeFileSync(item.outPath, html);
        successCount++;
        
        console.log(`[${i + 1}/${missing.length}] Fetched ${item.slug}`);

        if (successCount > 0 && successCount % 16 === 0) {
            console.log(`\n--- Batch of 16 completed. Waiting 70 seconds as requested... ---`);
            await new Promise(r => setTimeout(r, 70000));
        }
    } catch (e) {
        console.error(`[${i + 1}/${missing.length}] Failed to fetch ${item.slug}: ${e.message}`);
        // If we hit a 429, we should probably stop entirely to save the proxy.
        if (e.response && e.response.status === 429) {
           console.log("CRITICAL: Rate limit (429) reached. Stopping script to prevent IP ban.");
           break;
        }
    }
    
    // Random delay between 1.5s to 3.0s as requested by user
    const delay = Math.floor(Math.random() * 1500) + 1500;
    await new Promise(r => setTimeout(r, delay));
  }
  
  console.log(`\nDone! Fetched ${successCount} devices natively.`);
}

main().catch(console.error);
