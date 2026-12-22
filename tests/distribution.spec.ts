import { expect, test } from '@playwright/test';

const PRODUCT_PAGES = ['/', '/tools/', '/slo-plugin/', '/docs/', '/changelog/', '/jmeter-mcp/', '/free-forever/'];

test.describe('JMeter MCP product page', () => {
  test('loads with install command, version, tools, GitHub CTA and trademark credit', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const res = await page.goto('/jmeter-mcp/', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(/JMeter MCP/i);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/JMeter MCP/i);
    const main = page.getByRole('main');
    await expect(main.getByText('uvx perfsage-jmeter-mcp').first()).toBeVisible();
    await expect(main.getByText(/0\.4\.0/).first()).toBeVisible();
    await expect(main.getByText(/13 tools/i).first()).toBeVisible();
    await expect(main.getByRole('link', { name: /View on GitHub/i }).first()).toHaveAttribute(
      'href',
      /github\.com\/perfsage\/perfsage-jmeter-mcp/,
    );
    await expect(
      main.getByText(/Apache JMeter is a trademark of the Apache Software Foundation/i),
    ).toBeVisible();
    await expect(main.getByText(/not affiliated with or endorsed by the ASF/i)).toBeVisible();
    expect(errors, `Console errors on /jmeter-mcp/: ${errors.join('; ')}`).toEqual([]);
  });
});

test.describe('Accurate product claims', () => {
  test('product pages do not advertise AI Test Insights or the fake Python API', async ({ page }) => {
    for (const path of PRODUCT_PAGES) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const html = await page.content();
      expect(html, `AI Test Insights on ${path}`).not.toMatch(/AI Test Insights|AI-Powered Test Insights/i);
      expect(html, `fake Python API on ${path}`).not.toMatch(/from perfsage import|anomaly_mode/);
    }
  });

  test('homepage links JMeter MCP', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header.hero a[href="/jmeter-mcp/"]')).toBeVisible();
  });

  test('SLO Reporter page describes the Backend Listener, not AI or Reveal streaming', async ({ page }) => {
    await page.goto('/slo-plugin/', { waitUntil: 'domcontentloaded' });
    const main = page.getByRole('main');
    await expect(main.getByText('com.perfsage.jmeter.SLOAnalysisListener').first()).toBeVisible();
    const text = await main.innerText();
    expect(text).not.toMatch(/\bAI\b|machine learning|ML models|AI-powered|Python API/i);
    expect(text).not.toMatch(/stream(s|ing)? (samples |results )?to Reveal/i);
    expect(text).toMatch(/MIT/);
    await expect(main.getByRole('link', { name: /View on GitHub/i }).first()).toHaveAttribute(
      'href',
      /github\.com\/perfsage\/perfsage-slo-reporter/,
    );
  });

  test('tools page separates open-source products from consulting', async ({ page }) => {
    await page.goto('/tools/', { waitUntil: 'domcontentloaded' });
    const products = page.locator('#products');
    const consulting = page.locator('#consulting');
    for (const name of ['PerfSage JMeter MCP', 'PerfSage Reveal', 'PerfSage SLO Reporter', 'PerfSage SignalPilot']) {
      await expect(products.getByRole('heading', { name })).toBeVisible();
    }
    await expect(products).not.toContainText(/Chaos Engineering|Mentorship|AI Test Insights/);
    await expect(consulting.getByRole('heading', { name: /Chaos Engineering/i })).toBeVisible();
    await expect(consulting.getByRole('heading', { name: '1:1 Mentorship' })).toBeVisible();
    await expect(products.locator('a[href="/jmeter-mcp/"]').first()).toBeVisible();
  });
});

test.describe('Docs getting started', () => {
  test('docs cover Reveal, SignalPilot and JMeter MCP with released commands', async ({ page }) => {
    await page.goto('/docs/', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/Documentation/i);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: /Reveal/i }).first()).toBeVisible();
    await expect(main.getByRole('heading', { name: /SignalPilot/i }).first()).toBeVisible();
    await expect(main.getByRole('heading', { name: /JMeter MCP/i }).first()).toBeVisible();
    await expect(main.getByRole('heading', { name: /SLO Reporter/i }).first()).toBeVisible();
    const text = await main.innerText();
    expect(text).toContain('docker pull aashu3201/reveal:latest');
    expect(text).toContain('docker run');
    expect(text).toContain('reveal analyze results.jtl');
    expect(text).toContain('https://raw.githubusercontent.com/perfsage/signalpilot/v1.1.0/deploy/signalpilot-rbac.yaml');
    expect(text).not.toContain('kubectl apply -f deploy/signalpilot-rbac.yaml');
    expect(text).toContain('uvx perfsage-jmeter-mcp');
    expect(text).toContain('perfsage_signalpilot-1.1.0-py3-none-any.whl');
    expect(text).toContain('com.perfsage.jmeter.SLOAnalysisListener');
    expect(text).not.toContain('pip install perfsage-signalpilot');
    expect(text).not.toContain('java -jar perfsage-slo-reporter');
    expect(text).not.toContain('mvn dependency:copy');
    expect(text).not.toMatch(/Reveal Listener|reveal-locust|perfsage\.yaml/);
  });
});

test.describe('Free forever pledge and Cloud waitlist', () => {
  test('pledge page states MIT and that Cloud is a waitlist, not a product', async ({ page }) => {
    await page.goto('/free-forever/', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/Free forever/i);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/free forever/i);
    const main = page.getByRole('main');
    await expect(main).toContainText('MIT');
    await expect(main).toContainText('2027');
    const waitlist = page.locator('#cloud-waitlist');
    await expect(waitlist.getByRole('heading', { name: /PerfSage Cloud/i })).toBeVisible();
    await expect(waitlist).toContainText(/not open yet|waitlist/i);
    await expect(page.locator('form')).toHaveCount(0);
    await expect(waitlist.getByRole('link', { name: /waitlist|email|hello@/i }).first()).toHaveAttribute(
      'href',
      /mailto:hello@perfsage\.com/,
    );
  });
});

test.describe('Discovery', () => {
  test('llms.txt answers the three practitioner questions without bake-off claims', async ({ page }) => {
    const res = await page.goto('/llms.txt', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBe(200);
    const body = await page.locator('body').innerText();
    expect(body).toMatch(/how (do i|to) analyse a (jmeter )?jtl/i);
    expect(body).toMatch(/how do k6 and jmeter results compare/i);
    expect(body).toMatch(/kubernetes root cause after a load test/i);
    expect(body).toMatch(/latency definitions match/i);
    expect(body).toContain('https://perfsage.com/jmeter-mcp/');
    expect(body).toContain('https://perfsage.com/free-forever/');
    expect(body).not.toMatch(/AI Test Insights/);
    expect(body).not.toMatch(/bake-off|four-tool/i);
    expect(body).not.toContain('pip install perfsage-signalpilot');
    expect(body).toContain('docker run');
    expect(body).not.toMatch(/docker pull aashu3201\/reveal:latest\nreveal analyze/);
  });

  test('homepage install snippet runs Reveal in Docker, not a host binary', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const snippet = await page.locator('.code-block[aria-label="Released install commands"]').innerText();
    expect(snippet).toContain('docker run');
    expect(snippet).toContain('PERFSAGE_SECRET');
    expect(snippet).not.toMatch(/docker pull aashu3201\/reveal:latest\s+reveal analyze/);
  });

  test('changelog records the released SLO Reporter 0.1.0', async ({ page }) => {
    await page.goto('/changelog/', { waitUntil: 'domcontentloaded' });
    const text = await page.getByRole('main').innerText();
    expect(text).not.toMatch(/Coming Soon/i);
    expect(text).toMatch(/8 April 2026|2026-04-08/);
    expect(text).toMatch(/Not published to Maven Central/i);
    expect(text).not.toMatch(/publishing pipeline/i);
  });

  test('nav and footer link the JMeter MCP page', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.nav-dropdown__menu a[href="/jmeter-mcp/"]')).toHaveCount(1);
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'JMeter MCP' })).toHaveAttribute('href', '/jmeter-mcp/');
  });
});
