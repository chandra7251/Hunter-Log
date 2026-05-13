const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('BROWSER_CONSOLE:', msg.text()));
  page.on('pageerror', error => console.error('BROWSER_ERROR:', error.message));

  console.log('Navigating to localhost:8100...');
  await page.goto('http://localhost:8100', { waitUntil: 'networkidle2' });
  
  console.log('Waiting for app to initialize...');
  await page.waitForSelector('.giant-start-btn', { timeout: 10000 }).catch(e => console.log('Timeout waiting for start btn'));
  
  console.log('Clicking "Start Training" button...');
  await page.click('.giant-start-btn').catch(e => console.log('Could not click start btn'));
  
  console.log('Waiting 2 seconds to see if anything changes...');
  await new Promise(r => setTimeout(r, 2000));
  
  console.log('Current URL:', page.url());
  
  await browser.close();
})();
