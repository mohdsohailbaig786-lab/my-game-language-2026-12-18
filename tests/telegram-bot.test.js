// The Telegram bot script (telegram/bot.js): it loads, its message builders work on fake updates,
// and it never needs the network or a real token here.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.js';
import * as bot from '../telegram/bot.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOT = join(ROOT, 'telegram', 'bot.js');
const HUB_URL = bot.DEFAULT_MINI_APP_URL;
const exportFiles = readdirSync(join(ROOT, 'exports')).filter((f) => f.endsWith('.html')).sort();

function privateMessage(text) {
  return { update_id: 1, message: { message_id: 9, chat: { id: 4242, type: 'private' }, text } };
}

test('bot: the script loads with node --check (syntax only, no token needed)', () => {
  const res = spawnSync(process.execPath, ['--check', BOT], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
});

test('bot: the games list matches the export files, one for one', () => {
  assert.equal(bot.GAMES.length, exportFiles.length);
  for (const g of bot.GAMES) {
    assert.ok(exportFiles.includes(g.file), `${g.file} is in exports/`);
    assert.ok(g.title && g.desc, `${g.file} has a title and a description`);
  }
});

test('bot: the default Mini App URL is the Pages hub, and a custom https one is used', () => {
  assert.equal(bot.miniAppUrl({}), HUB_URL);
  assert.equal(bot.miniAppUrl({ MINI_APP_URL: '  https://example.test/telegram/index.html ' }), 'https://example.test/telegram/index.html');
  assert.ok(HUB_URL.endsWith('/telegram/index.html'));
});

test('bot: a MINI_APP_URL that is not https, or not a URL, is refused with a plain message', () => {
  assert.throws(() => bot.miniAppUrl({ MINI_APP_URL: 'http://example.test/index.html' }), /https:\/\/ se shuru/);
  assert.throws(() => bot.miniAppUrl({ MINI_APP_URL: 'not a link' }), /theek nahi hai/);
});

test('bot: /start replies in Roman Urdu with a button that opens the Mini App', () => {
  const r = bot.replyFor(privateMessage('/start'), HUB_URL);
  assert.equal(r.chat_id, 4242);
  assert.ok(r.text.includes('Assalam o alaikum'), 'Roman Urdu greeting');
  const button = r.reply_markup.inline_keyboard[0][0];
  assert.equal(button.text, 'Khel shuru karein');
  assert.deepEqual(button.web_app, { url: HUB_URL });
});

test('bot: /games lists every game with a link, and the hub button', () => {
  const r = bot.replyFor(privateMessage('/games'), HUB_URL);
  for (const g of bot.GAMES) {
    assert.ok(r.text.includes(g.title), `${g.title} is listed`);
  }
  const rows = r.reply_markup.inline_keyboard;
  assert.equal(rows.length, bot.GAMES.length + 1);
  bot.GAMES.forEach((g, i) => {
    assert.equal(rows[i][0].url, `https://mohdsohailbaig786-lab.github.io/my-game-language-2026-12-18/exports/${g.file}`);
  });
  assert.deepEqual(rows[rows.length - 1][0].web_app, { url: HUB_URL });
});

test('bot: /help lists the three commands, and /start@SomeBot counts as /start', () => {
  const help = bot.replyFor(privateMessage('/help'), HUB_URL);
  for (const word of ['/start', '/games', '/help']) assert.ok(help.text.includes(word), `${word} in help`);
  const start = bot.replyFor(privateMessage('/start@MirzaBot extra words'), HUB_URL);
  assert.ok(start.reply_markup.inline_keyboard, 'start with a bot name still shows the button');
});

test('bot: other private text gets the "try /help" answer; group chatter gets nothing', () => {
  const other = bot.replyFor(privateMessage('kya hal hai'), HUB_URL);
  assert.ok(other.text.includes('/help'));
  const group = { update_id: 2, message: { chat: { id: -100, type: 'supergroup' }, text: 'hello all' } };
  assert.equal(bot.replyFor(group, HUB_URL), null);
  const groupCmd = { update_id: 3, message: { chat: { id: -100, type: 'supergroup' }, text: '/games' } };
  assert.ok(bot.replyFor(groupCmd, HUB_URL), 'a command in a group is answered');
});

test('bot: updates without a text message are ignored', () => {
  assert.equal(bot.replyFor({ update_id: 4, edited_message: { chat: { id: 1 }, text: '/start' } }, HUB_URL), null);
  assert.equal(bot.replyFor({ update_id: 5, message: { chat: { id: 1 } } }, HUB_URL), null);
  assert.equal(bot.replyFor(null, HUB_URL), null);
});

test('bot: handleUpdate sends one sendMessage call through the send function it is given', async () => {
  const sent = [];
  const send = async (method, params) => { sent.push({ method, params }); return {}; };
  assert.equal(await bot.handleUpdate(privateMessage('/help'), HUB_URL, send), true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].method, 'sendMessage');
  assert.equal(sent[0].params.chat_id, 4242);
  assert.equal(await bot.handleUpdate({ update_id: 9 }, HUB_URL, send), false);
  assert.equal(sent.length, 1, 'nothing sent for an update with no message');
});

test('bot: scrub hides the token in any text', () => {
  const token = '123456:ABCdefGHIjklMNOpqrSTUvwxYZ_0123456';
  assert.equal(bot.scrub(`failed at https://x/bot${token}/getUpdates`, token), 'failed at https://x/bot[token]/getUpdates');
  assert.equal(bot.scrub('plain', ''), 'plain');
});

test('bot: commandOf reads the command word only', () => {
  assert.equal(bot.commandOf('/Start'), '/start');
  assert.equal(bot.commandOf('/games@MirzaBot'), '/games');
  assert.equal(bot.commandOf('hello /games'), '');
  assert.equal(bot.commandOf(''), '');
});

test('bot: the source has no token-shaped text and does not read a token from anywhere but the env', () => {
  const src = readFileSync(BOT, 'utf8');
  assert.equal(/\d{6,}:[A-Za-z0-9_-]{30,}/.test(src), false, 'no token-looking string in the file');
  assert.ok(src.includes('process.env.TELEGRAM_BOT_TOKEN'), 'the token comes from the env var');
  assert.ok(existsSync(BOT));
});
