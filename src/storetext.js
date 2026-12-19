// Draft store texts for the example games, in English and Hinglish (Roman Urdu).
// These are drafts for the member to read and change. Nothing here is posted anywhere.
// Style rules (checked by tests): no exclamation marks, no emoji, plain words.
export const GAMES = [
  {
    slug: 'coin-hop',
    file: 'coins.mg',
    title: 'Coin Hop',
    short: {
      en: 'Hop between platforms, collect all 6 coins, and avoid the bug. You have 3 lives.',
      hi: 'Platforms par koodkar sabhi 6 coins jama karein, aur bug se bachein. Aapke paas 3 lives hain.',
    },
    controls: {
      en: 'Arrow keys move. Space or Up jumps. On a phone, use the buttons under the game. Enter starts.',
      hi: 'Arrow keys se chalein. Space ya Up se koodein. Phone par game ke neeche ke buttons use karein. Enter se shuru karein.',
    },
  },
  {
    slug: 'space-shooter',
    file: 'shooter.mg',
    title: 'Space Shooter',
    short: {
      en: 'Shoot the ships before they reach the bottom. Each ship you destroy is 10 points. You have 3 lives.',
      hi: 'Ships neeche pahunchne se pehle goli maar kar gira dein. Har ship par 10 points. Aapke paas 3 lives hain.',
    },
    controls: {
      en: 'Touch and drag to move. Hold a finger down to auto-fire. Arrow keys and Space work too.',
      hi: 'Ungli se drag karke chalayein. Ungli rakhne par goli khud chalti hai. Arrow keys aur Space bhi chalte hain.',
    },
  },
  {
    slug: 'maze-runner',
    file: 'maze.mg',
    title: 'Maze Runner',
    short: {
      en: 'Collect every gem in three mazes, then reach the green exit. Ghosts take one life each.',
      hi: 'Teen mazes mein sabhi gems jama karein, phir hari exit tak pahunchein. Ghost se ek life jati hai.',
    },
    controls: {
      en: 'Arrow keys move one step at a time. On a phone, use the touch buttons under the game. Enter or touch starts.',
      hi: 'Arrow keys se ek step chalein. Phone par game ke neeche ke touch buttons use karein. Enter ya touch se shuru karein.',
    },
  },
  {
    slug: 'tile-pick',
    file: 'tile-pick.mg',
    title: 'Tile Pick',
    short: {
      en: 'Six number tiles come out shuffled. Take them from smallest to biggest, with as few mistakes as you can.',
      hi: 'Chhe number ki tiles bikhri hui aati hain. Inhe chhote se bade tarteeb mein uthayein, aur kam se kam ghalti karein.',
    },
    controls: {
      en: 'Left and Right arrow keys move the cursor. Space takes the tile. Enter starts a new round. On a phone, use the buttons under the game.',
      hi: 'Left aur Right arrow keys se cursor chalayein. Space se tile lein. Enter se nayi baazi shuru karein. Phone par game ke neeche ke buttons use karein.',
    },
  },
  {
    slug: 'sky-hop',
    file: 'sky-hop.mg',
    title: 'Sky Hop',
    short: {
      en: 'Hop across platforms in three levels, collect the coins, and reach the flag. You have 3 lives.',
      hi: 'Teen levels mein platforms par koodkar coins jama karein, aur jhande tak pahunchein. Aapke paas 3 lives hain.',
    },
    controls: {
      en: 'Arrow keys move left and right. Space or Up jumps. On a phone, use the buttons under the game. Enter starts.',
      hi: 'Arrow keys se left aur right chalein. Space ya Up se koodein. Phone par game ke neeche ke buttons use karein. Enter se shuru karein.',
    },
  },
  {
    slug: 'brick-breaker',
    file: 'brick-breaker.mg',
    title: 'Brick Breaker',
    short: {
      en: 'Bounce the ball off the paddle and break every brick in three levels. You have 3 lives.',
      hi: 'Paddle se gend uchhal kar sabhi eenten todein, teen levels mein. Aapke paas 3 lives hain.',
    },
    controls: {
      en: 'Left and Right arrow keys or drag move the paddle. Space or a tap launches the ball. Enter starts.',
      hi: 'Left aur Right arrow keys ya drag se paddle chalayein. Space ya tap se gend chalayein. Enter se shuru karein.',
    },
  },
];

// The plain text file that goes next to each zip. It repeats the draft in both languages.
export function storeText(game) {
  return [
    `${game.title}`,
    '',
    'Short description (English)',
    game.short.en,
    '',
    'Short description (Hinglish)',
    game.short.hi,
    '',
    'Controls (English)',
    game.controls.en,
    '',
    'Controls (Hinglish)',
    game.controls.hi,
    '',
    'Draft only. Nothing is uploaded. Check the site\'s current rules before you submit.',
    '',
  ].join('\n');
}
