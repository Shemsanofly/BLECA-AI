// Captures the screenshots in docs/competition/screenshots. See the README there.
const { chromium } = require('playwright');
const OUT = require('path').resolve(__dirname, '../docs/competition/screenshots') + '/';
const B = 'http://localhost:3100';
async function login(p, who) {
  await p.goto(B + '/login');
  await p.getByLabel('Email').fill(`${who}@example.org`);
  await p.getByLabel('Password', { exact: true }).fill('password123');
  await p.getByRole('button', { name: 'Log in' }).click();
  await p.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 15000 });
}
(async () => {
  const b = await chromium.launch();
  const sizes = [['desktop', 1440, 900, 2], ['tablet', 834, 1112, 2], ['phone', 390, 844, 3]];
  for (const [name, w, h, dpr] of sizes) {
    await fetch('http://localhost:54321/__reset', { method: 'POST' });
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(B + '/'); await p.waitForLoadState('networkidle');
    await p.screenshot({ path: `${OUT}${name}-01-landing.png` });
    await p.getByRole('tab', { name: 'What is blockchain?' }).click();
    await p.locator('[role=tabpanel]').scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${OUT}${name}-02-landing-explainer-below-line.png` });
    await login(p, 'learner');
    await p.goto(B + '/dashboard'); await p.waitForLoadState('networkidle');
    await p.screenshot({ path: `${OUT}${name}-03-dashboard.png` });
    await p.goto(B + '/tutor'); await p.waitForLoadState('networkidle');
    const box = p.getByLabel('Ask a question…');
    await box.fill('What is a list?'); await box.press('Enter');
    await p.getByText('From course materials').first().waitFor();
    await p.getByRole('button', { name: 'How this answer was checked' }).last().click();
    await p.getByTestId('evidence-trail').last().scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}${name}-04-tutor-evidence.png` });
    await p.goto(B + '/roadmap'); await p.waitForLoadState('networkidle');
    await p.screenshot({ path: `${OUT}${name}-05-roadmap.png` });
    await ctx.close();
  }
  // desktop only: staff views, then the sign-up page
  await fetch('http://localhost:54321/__reset', { method: 'POST' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(B + '/signup'); await p.waitForLoadState('networkidle');
  await p.screenshot({ path: `${OUT}desktop-07-signup.png` });
  await login(p, 'admin');
  await p.goto(B + '/dashboard'); await p.waitForLoadState('networkidle');
  await p.getByText('Answers rated not helpful').waitFor();
  await p.screenshot({ path: `${OUT}desktop-08-staff-dashboard.png` });
  await p.goto(B + '/admin/tutor-answers'); await p.waitForLoadState('networkidle');
  await p.screenshot({ path: `${OUT}desktop-06-admin-tutor-answers.png` });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
