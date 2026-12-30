// End-to-end smoke test against a built app: pages open without errors, private pages send
// visitors to log in, and the security headers are there. Usage: node e2e/smoke.cjs http://localhost:3000
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";

(async () => {
  const problems = [];
  const home = await fetch(base + "/login");
  for (const h of ["x-frame-options", "x-content-type-options", "referrer-policy", "content-security-policy"])
    if (!home.headers.get(h)) problems.push(`missing header ${h}`);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, serviceWorkers: "block" });
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  // No real database in tests.
  await page.route("**/*.supabase.co/**", (route) => route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"message":"no"}' }));

  const fits = async (path) => {
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push(`${path}: wider than the screen`);
  };
  for (const path of ["/welcome", "/login", "/register", "/offline", "/reset"]) {
    await page.goto(base + path, { waitUntil: "networkidle" });
    if (!(await page.locator("body").innerText()).trim()) problems.push(`${path}: empty page`);
    await fits(path);
  }
  await page.goto(base + "/");
  await page.waitForURL(/\/welcome/, { timeout: 15000 }).catch(() => problems.push("/: did not show the welcome page"));
  for (const path of ["/me", "/practice", "/admin"]) {
    await page.goto(base + path);
    await page.waitForURL(/\/login/, { timeout: 15000 }).catch(() => problems.push(`${path}: did not ask to log in`));
  }
  await browser.close();
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log("Smoke test passed");
})();
