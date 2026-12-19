#!/usr/bin/env node
// Mirza games: a small Telegram bot (optional). /start shows a button that opens the Mini App hub,
// /games lists the games, /help explains the commands. Long polling, no packages: Node 18+ only.
//
// The token comes ONLY from the environment variable TELEGRAM_BOT_TOKEN. It is never written to a
// file and never printed. Optional: MINI_APP_URL (must start with https://), the page the buttons open.
//
// Run: TELEGRAM_BOT_TOKEN=... node telegram/bot.js
// The menu button in BotFather works with no server. This script is only needed for the /start and /games messages.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_MINI_APP_URL = 'https://mohdsohailbaig786-lab.github.io/my-game-language-2026-12-18/telegram/index.html';

// The games in exports/. The hub page (telegram/index.html) lists the same files; tests check that they match.
export const GAMES = [
  { file: 'coin-hop.html', title: 'Coin Hop', desc: 'Platforms par koodkar 6 sikke jama karein, aur bug se bachein.' },
  { file: 'space-shooter.html', title: 'Space Shooter', desc: 'Neeche se goli chalayein, upar se aate dushman ko gira dein.' },
  { file: 'maze-runner.html', title: 'Maze Runner', desc: 'Teen mazes mein saare gems jama karke hari exit tak pahunchein.' },
  { file: 'tile-pick.html', title: 'Tile Pick', desc: 'Chhe number ki tiles ko chhote se bade tarteeb mein uthayein.' },
  { file: 'sky-hop.html', title: 'Sky Hop', desc: 'Platformer, teen levels. Sikke jama karein aur jhande tak pahunchein.' },
  { file: 'brick-breaker.html', title: 'Brick Breaker', desc: 'Paddle se gend uchhal kar teen levels ki saari eenten todein.' },
];

// Returns the Mini App page URL. Telegram needs https for web_app buttons.
export function miniAppUrl(env = {}) {
  const raw = (env.MINI_APP_URL || '').trim() || DEFAULT_MINI_APP_URL;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('MINI_APP_URL theek nahi hai. Pura https:// wala link likhein.');
  }
  if (url.protocol !== 'https:') throw new Error('MINI_APP_URL https:// se shuru hona chahiye.');
  return url.href;
}

// The page of one game, next to the hub page: telegram/index.html -> exports/<file>.
export function gameUrl(miniApp, file) {
  return new URL(`../exports/${file}`, miniApp).href;
}

export function startMessage(miniApp) {
  return {
    text: 'Assalam o alaikum. Mirza games ab Telegram par hain. Neeche wale button se khel ki list khul jayegi.\n\nCommands: /games games ki list, /help madad.',
    reply_markup: { inline_keyboard: [[{ text: 'Khel shuru karein', web_app: { url: miniApp } }]] },
  };
}

export function gamesMessage(miniApp) {
  const lines = GAMES.map((g, i) => `${i + 1}. ${g.title}: ${g.desc}`);
  const rows = GAMES.map((g) => [{ text: g.title, url: gameUrl(miniApp, g.file) }]);
  rows.push([{ text: 'Sab games (app mein)', web_app: { url: miniApp } }]);
  return {
    text: `Mirza ki games:\n\n${lines.join('\n')}\n\nKisi game ka button dabayein.`,
    reply_markup: { inline_keyboard: rows },
  };
}

export function helpMessage() {
  return {
    text: 'Ye bot Mirza games ki list aur khel khol deta hai.\n\n/start: khel shuru karne wala button\n/games: games ki list\n/help: ye message',
  };
}

export function unknownMessage() {
  return { text: 'Samajh nahi aaya. /help likhein, ya /games se list dekhein.' };
}

// The command word of a message: "/start@SomeBot extra" -> "/start". Anything that is not a command gives ''.
export function commandOf(text) {
  const first = String(text || '').trim().split(/\s+/)[0] || '';
  if (!first.startsWith('/')) return '';
  return first.split('@')[0].toLowerCase();
}

// Pure: turns one Telegram update into the sendMessage parameters, or null when there is nothing to send.
// Groups get an answer only for the commands, so the bot does not talk over the group.
export function replyFor(update, miniApp) {
  const msg = update && update.message;
  if (!msg || typeof msg.text !== 'string' || !msg.chat) return null;
  const cmd = commandOf(msg.text);
  let body;
  if (cmd === '/start') body = startMessage(miniApp);
  else if (cmd === '/games') body = gamesMessage(miniApp);
  else if (cmd === '/help') body = helpMessage();
  else if (msg.chat.type === 'private') body = unknownMessage();
  else return null;
  return { chat_id: msg.chat.id, ...body };
}

// Removes the token from any text before it is printed or sent anywhere.
export function scrub(text, token) {
  let out = String(text);
  if (token) out = out.split(token).join('[token]');
  return out;
}

// Pure apart from the send function, which is passed in (tests pass a fake one).
export async function handleUpdate(update, miniApp, send) {
  const params = replyFor(update, miniApp);
  if (!params) return false;
  await send('sendMessage', params);
  return true;
}

export async function callApi(token, method, params = {}) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(70000),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Telegram ${method}: jawab samajh nahi aaya (HTTP ${res.status})`);
  }
  if (!data.ok) {
    const err = new Error(`Telegram ${method}: ${data.description || 'galti'} (code ${data.error_code || res.status})`);
    err.code = data.error_code || res.status;
    throw err;
  }
  return data.result;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function main(env = process.env) {
  const token = (env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) {
    console.error('Galti: TELEGRAM_BOT_TOKEN environment variable nahi hai. Token sirf environment mein dein, kisi file mein nahi.');
    process.exit(2);
  }
  let miniApp;
  try {
    miniApp = miniAppUrl(env);
  } catch (err) {
    console.error(`Galti: ${err.message}`);
    process.exit(2);
  }
  const send = (method, params) => callApi(token, method, params);
  console.log('Bot chal raha hai. Band karne ke liye Ctrl+C.');
  let offset = 0;
  for (;;) {
    try {
      const updates = await send('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] });
      for (const update of updates) {
        offset = update.update_id + 1;
        try {
          await handleUpdate(update, miniApp, send);
        } catch (err) {
          console.error(`Galti (message ${update.update_id}): ${scrub(err.message, token)}`);
        }
      }
    } catch (err) {
      console.error(`Galti: ${scrub(err.message, token)}`);
      if (err.code === 401) {
        console.error('Token theek nahi lagta. BotFather se naya token lein, aur purana /revoke karein.');
        process.exit(1);
      }
      await sleep(5000);
    }
  }
}

const isMain = Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  main().catch((err) => {
    console.error(`Galti: ${scrub(err && err.message, process.env.TELEGRAM_BOT_TOKEN || '')}`);
    process.exit(1);
  });
}
