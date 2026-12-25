// Small load test of the web pages: node scripts/load.mjs http://localhost:3000 [requests] [at once]
// Use a local or test server. Do not point it at production during study hours.
const [base = "http://localhost:3000", total = "500", parallel = "25"] = process.argv.slice(2);
const paths = ["/", "/login", "/practice", "/offline"];
const times = [];
let next = 0, failed = 0;

await Promise.all(Array.from({ length: Number(parallel) }, async () => {
  while (next < Number(total)) {
    const path = paths[next++ % paths.length], start = performance.now();
    try {
      const res = await fetch(base + path);
      await res.arrayBuffer();
      if (!res.ok) failed++;
    } catch { failed++; }
    times.push(performance.now() - start);
  }
}));
times.sort((a, b) => a - b);
const at = (p) => Math.round(times[Math.floor((times.length - 1) * p)]);
console.log(`${times.length} requests, ${failed} failed, median ${at(0.5)} ms, 95% ${at(0.95)} ms, slowest ${at(1)} ms`);
process.exit(failed ? 1 : 0);
