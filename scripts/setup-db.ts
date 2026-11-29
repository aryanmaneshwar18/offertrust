import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { getDbFilePath } from '../src/lib/db';
import { seedDatabase } from '../src/lib/db/seed';

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const force = args.has('--force') || args.has('-f');

  const dbPath = getDbFilePath();
  const dataDir = path.dirname(dbPath);
  const uploadsDemoDir = path.join(process.cwd(), 'uploads', 'demo');

  console.log('OfferTrust Database Setup');
  console.log('=========================');
  console.log(`Target JSON store: ${dbPath}`);
  console.log(`Mode: ${force ? 'FORCE RESEED' : 'INITIALIZE IF EMPTY'}`);

  await fsp.mkdir(dataDir, { recursive: true });
  await fsp.mkdir(uploadsDemoDir, { recursive: true });

  const result = await seedDatabase({ force });

  if (result.seeded) {
    console.log('\nDatabase seeded successfully!');
  } else {
    console.log(`\nSkipped seeding: ${result.reason}`);
  }

  console.log('\nCollection Counts:');
  for (const [collection, count] of Object.entries(result.counts)) {
    console.log(`  - ${collection}: ${count}`);
  }

  if (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1') {
    console.log('\nDemo Accounts (Password: Demo@2024!):');
    console.log('  - candidate@demo.com (Alex Rivera | candidate)');
    console.log('  - hr@demo.com        (Sarah Chen  | hr)');
    console.log('  - company@demo.com   (James Mitchell | company)');
    console.log('  - admin@demo.com     (Priya Sharma | admin)');
  }
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Database setup failed:', error);
    process.exit(1);
  });
