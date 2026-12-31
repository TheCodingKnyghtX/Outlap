import { statSync } from 'node:fs';
const file = new URL('../../out/outlap.html', import.meta.url);
const limit = 150_000_000;
const stat = statSync(file);
console.log(`HTML: ${stat.size} bytes (limit: < ${limit})`);
if (!stat.isFile() || stat.size === 0 || stat.size >= limit) {
  throw new Error('Expected a nonempty HTML artifact strictly under 150 MB');
}
