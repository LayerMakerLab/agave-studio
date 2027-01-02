// "Set up the shot" in the composer: it picks the model and keeps your words, rewrites them only when ticked, warns,
// starts no job, Undo puts the form back, a refused or bad answer changes nothing, and it fits at desktop and phone width. See README.md.
import { BASE, launch, studioPage, api, check, finish, problems } from './lib.mjs';

const browser = await launch();
const shots = process.env.SCREENSHOTS;
const IDEA = 'a red bicycle on a foggy pier';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const PNG2 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGNQaDgARAwQCgAkDgWBfAdHdAAAAABJRU5ErkJggg==';

const form = (page) => page.evaluate(() => {
  const v = (id) => document.getElementById(id).value;
  return { prompt: v('prompt'), model: v('model'), aspect: v('aspect'), duration: v('duration'), camera: v('camera') };
});
const jobs = async (page) => (await api(page, '/api/jobs')).data.jobs.length;
const write = async (page) => {
  await page.click('#shotWrite');
  await page.waitForFunction(() => !document.getElementById('shotWrite').disabled);
};

for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await studioPage(browser, name, viewport);
  await page.goto(`${BASE}/app/#video`);
  await page.waitForSelector('#shotRow:not([hidden])');
  await page.waitForFunction(() => document.getElementById('model').options.length > 2);
  const had = await jobs(page);

  await write(page);
  check((await page.textContent('#shotNote')).includes('Type your idea first'), `${name}: with no words it asks for the idea`);

  await page.fill('#prompt', IDEA);
  await page.selectOption('#model', 'fal/veo-3.1-t2v');
  await page.selectOption('#camera', 'handheld');
  const before = await form(page);
  check((await page.textContent('#shotWrite')) === 'Set up the shot · 1¢', `${name}: the price is on the button`);
  await write(page);
  const after = await form(page);
  check(after.prompt === IDEA && after.model !== before.model, `${name}: the model is picked and your words stay as they are`);
  check(after.camera === 'handheld', `${name}: your own camera move stays`);
  check((await page.textContent('#shotNote')).includes(': '), `${name}: it says which model and why`);
  check((await page.textContent('#shotWarn')) === '', `${name}: no warning when there is nothing to warn about`);
  check((await page.textContent('#shotWrite')) === 'Set it up again · 1¢', `${name}: pressing it again is offered`);
  check(!(await page.isDisabled('#generate')), `${name}: Generate is ready`);
  if (shots) await page.screenshot({ path: `${shots}/write-shot-${name}.png` });

  // Words typed after it ran are yours: Undo puts back the model and settings only.
  await page.fill('#prompt', `${IDEA}, at dawn`);
  await page.click('#shotUndo');
  const undone = await form(page);
  check(undone.prompt === `${IDEA}, at dawn` && undone.model === before.model, `${name}: Undo keeps words you typed since`);
  await page.fill('#prompt', `orbit ${IDEA}`);
  await write(page);
  check((await page.textContent('#shotWarn')).includes('warns'), `${name}: a warning is shown`);
  if (shots) await page.screenshot({ path: `${shots}/write-shot-warning-${name}.png` });
  await page.click('#shotUndo');
  check((await page.textContent('#shotWarn')) === '', `${name}: Undo takes the warning away`);

  // Rewriting is a choice, off until it is ticked.
  await page.fill('#prompt', IDEA);
  check(!(await page.isChecked('#shotRewrite')), `${name}: rewriting is off`);
  await page.check('#shotRewrite');
  check((await page.textContent('#shotWrite')) === 'Write the shot · 1¢', `${name}: the button says it will write`);
  await write(page);
  const written = await form(page);
  check(written.prompt !== IDEA && written.prompt.includes(IDEA), `${name}: a rewrite fills in a new prompt`);
  await write(page);
  check((await form(page)).prompt === written.prompt, `${name}: writing again starts from the idea, not from its own answer`);
  await page.click('#shotUndo');
  await page.uncheck('#shotRewrite');
  check(JSON.stringify(await form(page)) === JSON.stringify(before), `${name}: Undo puts the whole form back`);
  check(await page.isHidden('#shotUndo'), `${name}: Undo goes away`);

  await page.check('#shotKeep');
  await write(page);
  check((await form(page)).model === 'fal/veo-3.1-t2v', `${name}: Keep my model keeps it`);
  await page.click('#shotUndo');
  await page.uncheck('#shotKeep');
  check((await jobs(page)) === had, `${name}: nothing was generated`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: no sideways scroll`);

  // Other modes: pictures yes (not with a recipe), voice and 3D no.
  await page.click('.mode[data-mode="image"]');
  check(await page.isVisible('#shotRow'), `${name}: offered for pictures`);
  await page.selectOption('#recipe', 'grid4');
  check(await page.isHidden('#shotRow'), `${name}: not with a recipe, which writes its own prompt`);
  await page.selectOption('#recipe', '');
  await page.click('.mode[data-mode="audio"]');
  check(await page.isHidden('#shotRow'), `${name}: not for voice`);
  await page.context().close();
}

// With a start picture: the dearer price, and a keyframed move when the idea asks for one.
{
  const page = await studioPage(browser, 'picture');
  await page.goto(`${BASE}/app/#video`);
  await page.waitForSelector('#shotRow:not([hidden])');
  await page.setInputFiles('#fileIn', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  await page.waitForFunction(() => document.getElementById('shotWrite').textContent.endsWith('3¢'));
  await page.fill('#prompt', 'push in slowly while it blinks');
  await write(page);
  const f = await form(page);
  check(f.camera === 'dolly_in' && f.model === 'fal/kling-3-pro-i2v', 'picture: the keyframed move is picked on a model that makes it');
  check((await page.textContent('#cameraHint')).includes('keyframed'), 'picture: the composer says the move is keyframed');
  await page.click('#shotUndo');
  check((await form(page)).camera === '', 'picture: Undo takes the move away again');
  // An edit model that bills each picture sent: the price follows the number of pictures.
  await page.click('.mode[data-mode="image"]');
  await page.waitForFunction(() => [...document.getElementById('model').options].some((o) => o.value === 'fal/seedream-5.5-edit'));
  await page.selectOption('#model', 'fal/seedream-5.5-edit');
  const one = await page.textContent('#cost');
  await page.setInputFiles('#fileIn', { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from(PNG2, 'base64') });
  await page.waitForFunction((was) => document.getElementById('cost').textContent !== was, one);
  const two = await page.textContent('#cost');
  check(one.includes('0.07') && two.includes('0.08'), `picture: a second picture is in the price (${one} -> ${two})`);
  await page.context().close();
}

// Answers the page must not use: each leaves the form as it was. Served here, so nothing leaves the studio.
{
  const page = await studioPage(browser, 'refused');
  await page.goto(`${BASE}/app/#image`);
  await page.waitForSelector('#shotRow:not([hidden])');
  await page.fill('#prompt', IDEA);
  const before = await form(page);
  const cases = [
    [502, { error: 'bad_answer', usd: 0.01 }, 'It may have cost 1¢'],
    [504, { error: 'writer_lost', usd: 0.03 }, 'It may have cost 3¢'],
    [502, { error: 'writer_refused', status: 403 }, 'Nothing was charged'],
    [429, { error: 'shot_busy' }, 'Wait for one to finish'],
    [500, { error: '<img src=x onerror=alert(1)>' }, '<img src=x onerror=alert(1)>'],
  ];
  for (const [status, body, says] of cases) {
    await page.route('**/api/shot', (r) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }));
    await write(page);
    await page.unroute('**/api/shot');
    check((await page.textContent('#shotNote')).includes(says) && JSON.stringify(await form(page)) === JSON.stringify(before), `refused: ${body.error.slice(0, 20)} changes nothing and says so`);
  }
  const html = { shot: { model: 'fal/flux-schnell', mode: 't2i', prompt: '<b>x</b><img src=x onerror=alert(1)>', camera: null, aspect: null, duration: null, resolution: null, audio: null, why: '<img src=x onerror=alert(1)>', warning: '<img src=x onerror=alert(1)>' }, usd: 0.01 };
  await page.route('**/api/shot', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(html) }));
  await write(page);
  check((await page.locator('#shotRow img, #shotRow b').count()) === 0 && (await page.textContent('#shotNote')).includes('<img') && (await page.textContent('#shotWarn')).includes('<img'), 'refused: markup in an answer stays text');
  // The refusals above are the point here, so their HTTP errors don't count.
  for (let i = problems.length - 1; i >= 0; i--) if (/^refused (HTTP (5|429)|console\.error: Failed to load resource)/.test(problems[i])) problems.splice(i, 1);
  await page.context().close();
}

await browser.close();
finish();
