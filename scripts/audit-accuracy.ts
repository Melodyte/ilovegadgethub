import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import fs from 'fs';
import * as cheerio from 'cheerio';
import path from 'path';

dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function main() {
  const targets = [
    { name: 'Galaxy S20+', slug: 'samsung-galaxy-s20-plus', html: 'samsung-galaxy-s20-plus-10080.html' },
    { name: 'Galaxy S24 Ultra', slug: 'samsung-galaxy-s24-ultra-12771', html: 'samsung-galaxy-s24-ultra-12771.html' },
    { name: 'Galaxy Tab S9 FE', slug: 'samsung-galaxy-tab-s9-fe', html: 'samsung-galaxy-tab-s9-fe-12517.html' },
    { name: 'Galaxy Watch7', slug: 'samsung-galaxy-watch7', html: 'samsung-galaxy-watch7-13128.html' },
    { name: 'Galaxy S21 5G', slug: 'samsung-galaxy-s21-5g', html: 'samsung-galaxy-s21-5g-10626.html' }
  ];

  const results = [];

  for (const t of targets) {
    const db = await prisma.device.findUnique({
      where: { slug: t.slug },
      include: { keyFacts: true }
    });

    if (!db) {
      results.push({ target: t.name, status: 'NOT_IN_DB' });
      continue;
    }

    const htmlPath = path.resolve('.cache/gsmarena/samsung/details', t.html);
    if (!fs.existsSync(htmlPath)) {
      results.push({ target: t.name, status: 'HTML_MISSING' });
      continue;
    }

    const html = fs.readFileSync(htmlPath, 'utf8');
    const $ = cheerio.load(html);
    const specs: Record<string, Record<string, string>> = {};

    $('#specs-list table').each((_, tb) => {
      const section = $(tb).find('th').first().text().trim();
      const entries: Record<string, string> = {};
      $(tb).find('tr').each((__, r) => {
        const k = $(r).find('td.ttl').text().trim();
        const v = $(r).find('td.nfo').text().trim();
        if (k && v) entries[k] = v;
      });
      if (section) specs[section] = entries;
    });

    const l = specs.Launch || {};
    const b = specs.Battery || {};
    const d = specs.Display || {};

    results.push({
      target: t.name,
      db: {
        releaseDate: db.releaseDate?.toISOString().split('T')[0],
        announcedDate: db.announcedDate?.toISOString().split('T')[0],
        batteryMah: db.keyFacts?.batteryMah,
        chargingW: db.keyFacts?.usbType // Just checking a field
      },
      gsma: {
        announced: l.Announced,
        status: l.Status,
        batteryType: b.Type,
        charging: b.Charging,
        displayType: d.Type
      }
    });
  }

  console.log(JSON.stringify(results, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
