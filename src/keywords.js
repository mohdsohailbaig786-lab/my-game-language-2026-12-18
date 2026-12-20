// The one place where the language's words live.
// Each dialect maps its own words to the canonical keyword names the parser uses.
// To rename a keyword, change only the left-hand side here.

export const DIALECTS = {
  en: {
    let: 'let', fn: 'fn', if: 'if', else: 'else', while: 'while', return: 'return',
    true: 'true', false: 'false', and: 'and', or: 'or', not: 'not',
    when: 'when', every: 'every', start: 'start', frame: 'frame', key: 'key', touch: 'touch',
    for: 'for', in: 'in', break: 'break', continue: 'continue',
    scene: 'scene', enter: 'enter', switch: 'switch', const: 'const',
  },
  ur: {
    rakho: 'let', kaam: 'fn', agar: 'if', warna: 'else', jabtak: 'while', wapas: 'return',
    sach: 'true', jhoot: 'false', aur: 'and', ya: 'or', nahi: 'not',
    jab: 'when', har: 'every', shuru: 'start', frame: 'frame', key: 'key', touch: 'touch',
    dohrao: 'for', mein: 'in', bahar: 'break', aage: 'continue',
    manzar: 'scene', dakhil: 'enter', badlo: 'switch', pakka: 'const',
  },
};

// Words from other languages that Mirza does not have. Each one gives the Mirza way instead.
const nothingWord = (name) => ({
  en: `"${name}" is not a Mirza word. Mirza has no empty value, so give a value like 0 or ""`,
  ur: `"${name}" Mirza ka lafz nahi hai. Mirza mein khali value nahi hoti, jaise 0 ya "" likhein`,
});
// Says the Mirza way for a function name that other languages use.
const wordFor = (en, ur) => () => ({ en, ur });
export const FOREIGN_WORDS = new Map([
  ['setTimeout', wordFor('Mirza has no "setTimeout". To count frames, use timerSet(name, frames). timerDone(name) tells when the time is over', 'Mirza mein "setTimeout" nahi hota. Frames ginne ke liye timerSet(naam, frames) likhein. timerDone(naam) bataata hai ke waqt khatam hua ya nahi')],
  ['String', wordFor('Mirza has no "String". To turn a value into text, use toText(value)', 'Mirza mein "String" nahi hota. Value ko text banane ke liye toText(value) likhein')],
  ['parseInt', wordFor('Mirza has no "parseInt". To turn number text into a number, use toNumber(text)', 'Mirza mein "parseInt" nahi hota. Number wale text ko number banane ke liye toNumber(text) likhein')],
  ['parseFloat', wordFor('Mirza has no "parseFloat". To turn number text into a number, use toNumber(text)', 'Mirza mein "parseFloat" nahi hota. Number wale text ko number banane ke liye toNumber(text) likhein')],
  ['null', nothingWord], ['nil', nothingWord], ['None', nothingWord], ['undefined', nothingWord], ['NULL', nothingWord],
  ['append', wordFor("Mirza has no \"append\". To add a value to a list, use push(list, value)", "Mirza mein \"append\" nahi hota. List mein value dalne ke liye push(list, value) likhein")],
  ['length', wordFor("Mirza has no \"length\". To count the items in a list, use size(list)", "Mirza mein \"length\" nahi hota. List ke items ginne ke liye size(list) likhein")],
  ['forEach', wordFor("Mirza has no \"forEach\". To go through each item in a list, use: for x in list { ... }", "Mirza mein \"forEach\" nahi hota. List ke har item ke liye likhein: dohrao x mein list { ... }")],
  ['map', wordFor("Mirza has no \"map\". To make a new list from another list, use a for loop and push", "Mirza mein \"map\" nahi hota. Nayi list banane ke liye dohrao aur push use karein")],
  ['filter', wordFor("Mirza has no \"filter\". To keep only some items, use a for loop with if and push", "Mirza mein \"filter\" nahi hota. Kuch items chunne ke liye dohrao aur agar ke saath push use karein")],
  ['new', wordFor("Mirza has no \"new\". To make an empty list use newList(). A record looks like { x: 1, y: 2 }", "Mirza mein \"new\" nahi hota. Khali list ke liye newList() likhein. Record aisa dikhta hai: { x: 1, y: 2 }")],
  ['this', wordFor("Mirza has no \"this\". Give a fn the values it needs as numbers or records, like move(player, 2)", "Mirza mein \"this\" nahi hota. Fn ko jo values chahiye woh number ya record ke taur par bhejein, jaise move(player, 2)")],
  ['random', wordFor('Mirza has no "random". For a number from 0 up to 1 use rand(), and for a whole number in a range use randInt(lo, hi)', 'Mirza mein "random" nahi hai. 0 se 1 tak number ke liye rand(), aur poore number ki range ke liye randInt(lo, hi) likhein')],
  ['alert', wordFor('Mirza has no "alert". To show a message, use print(value), or text(message, x, y, color) on the screen', 'Mirza mein "alert" nahi hai. Message dikhane ke liye print(value) ya screen par text(message, x, y, color) likhein')],
  ['Date', wordFor('Mirza has no "Date". To count time, use frameCount() or timerSet(name, frames)', 'Mirza mein "Date" nahi hota. Waqt ginne ke liye frameCount() ya timerSet(naam, frames) likhein')],
  ['document', wordFor('Mirza has no "document". Draw with rect, circle, text or drawSprite, the game screen is 320 x 400', 'Mirza mein "document" nahi hota. Tasveer aur text ke liye rect, circle, text ya drawSprite likhein. Screen 320 x 400 hai')],
  ['window', wordFor('Mirza has no "window". The game screen is 320 x 400 and the page is handled for you', 'Mirza mein "window" nahi hota. Game ki screen 320 x 400 hai, aur page ka kaam apne aap hota hai')],
  ['require', wordFor('Mirza has no "require" and no imports. A game is one file, and every built-in is ready to use', 'Mirza mein "require" nahi hota aur import bhi nahi hote. Game ek hi file hai, aur built-in naam apne aap tayyar hain')],
]);

// Built-in names that can also be written in a dialect (game API names stay English).
export const BUILTIN_ALIASES = {
  en: {},
  ur: { likho: 'print' },
};
