/**
 * npx tsx tools/dev/screenshot.ts <url> <out-prefix> [widths=390,1440] [scrollSteps=0]
 * Screenshots of a page in the locally installed Chrome (development aid, not part of the build).
 * With scrollSteps > 0 it scrolls through the page and takes one screenshot per step.
 */
import puppeteer from 'puppeteer-core';

const [url, out, widthsArg = '390,1440', stepsArg = '0'] = process.argv.slice(2);
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  for (const w of widthsArg.split(',').map(Number)) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.setViewport({ width: w, height: w < 600 ? 844 : 900, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 600));
    const steps = Number(stepsArg);
    if (steps === 0) await page.screenshot({ path: `${out}-${w}.png`, fullPage: true });
    else {
      const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let i = 0; i <= steps; i++) {
        await page.evaluate((y) => scrollTo(0, y), Math.round((h * i) / steps));
        await new Promise((r) => setTimeout(r, 500));
        await page.screenshot({ path: `${out}-${w}-${String(i).padStart(2, '0')}.png` });
      }
    }
    if (errors.length) console.log(`errors at ${w}px:\n  ${errors.join('\n  ')}`);
    await page.close();
  }
} finally {
  await browser.close();
}
