# Mirza: browser games ki chhoti zaban

Mirza ek chhota coding language hai jo browser games banane ke liye bana hai. Code likhein, Mirza use check karta hai, phir game chalti hai. Do bolian hain: English (`.mg` file) aur Roman Urdu (`.mgur` file). Koi bahar ki library nahi, sirf plain JavaScript (ES modules), Node 18 ya us se naya.

Galti ka message `.mgur` file mein Roman Urdu mein aata hai, line aur column ke saath. `.mg` file mein English mein.

Live playground (browser mein code likho aur chalao): https://mohdsohailbaig786-lab.github.io/my-game-language-2026-12-18/web/


## Ek chhoti misaal

```
let score = 0
when key "Enter" {
  score = score + 1
}
every frame {
  clear("#0f172a")
  text("Score " + score, 8, 20, "white")
}
```

## Examples

- `examples/snake.mg`: saanp, arrow keys se chalta hai, khana khata hai, deewar ya apne aap se takra jaye to khel khatam. Touch se dobara shuru.
- `examples/catch.mg`: tokri se girti bindiyan pakro. Teen chhootein to khel khatam.
- `examples/ur/catch.mgur`: wahi catch game, Roman Urdu keywords mein.
- `examples/ur/snake.mgur`: wahi snake game, Roman Urdu keywords aur naamon mein.
- `examples/dodge.mg`: ulkaen upar se girti hain, jahaaz ko bachana hai. Title, khel aur khatam screens hain. `for` loop, `range`, `frameCount` aur saved best score ka istemal hai.
- `examples/ur/dodge.mgur`: wahi dodge game, Roman Urdu mein.
- `examples/shooter.mg`: space shooter. Jahaz neeche se goli chalata hai, dushman jahaz upar se aate hain. Records, scenes (title, khel, game over), sprites, sounds, timers aur saved best score ka istemal hai.
- `examples/ur/shooter.mgur`: wahi shooter game, Roman Urdu mein.
- `examples/coins.mg`: sikka jumping (coin hop). Character plateforms par kood kar 6 sikke jama karta hai. Ek bug zameen par chalta hai, usse takrane par ek zindagi jaati hai. Records, title, khel, jeet aur game over screens, animated sprites, particles aur sounds ka istemal hai.
- `examples/ur/coins.mgur`: wahi sikka jumping game, Roman Urdu mein.
- `examples/maze.mg`: maze runner. Teen maze hain, har maze mein saare peele gem jama karke hari exit tak jana hai. Ghosts corridor mein chalte hain, ghost se ek zindagi jaati hai. Scenes, records, sprites, timers, sounds aur saved best score ka istemal hai.
- `examples/ur/maze.mgur`: wahi maze runner, Roman Urdu mein.
- `examples/tile-pick.mg`: chhe number ki tiles ko chhote se bade tarteeb mein uthana. Left aur Right se cursor, Space se tile lena. `sort`, `join`, `removeAt` aur `continue` ka istemal hai.
- `examples/ur/tile-pick.mgur`: wahi tile-pick, Roman Urdu mein.
- `examples/sky-hop.mg`: platformer, gravity, jump, coins, 3 levels, title aur win screen. Left/Right se chalna, Space ya touch se jump.
- `examples/ur/sky-hop.mgur`: wahi Sky Hop, Roman Urdu mein.
- `examples/brick-breaker.mg`: brick breaker. Gend paddle, deewaron aur eenton se uchhalti hai, teen level, teen zindagiyan. Paddle ke kinaare par lagne wali gend tircha udti hai. Scenes, records, sounds, particles aur saved best score ka istemal hai.
- `examples/ur/brick-breaker.mgur`: wahi Brick Breaker, Roman Urdu mein.

## Kaise chalayein

Node 18 ya us se naya chahiye.

1. Repo download karein ya clone karein.
2. Test chalayein: `npm test`
   (Game ko ek hi HTML file mein banane ke liye `docs/EXPORT.md` dekhein. Teen tayyar files `exports/` mein hain.)
3. Kisi file ko check karein (bina chalaye): `node bin/check.js examples/snake.mg`
4. Bina window ke chalayein (30 seconds ke 1800 frames, print saath dikhaye): `node bin/run.js examples/catch.mg --frames 1800`
5. Browser mein playground: `npm start`, phir browser mein `http://localhost:8000/web/` kholen. Phone par neeche touch pad hai (left, right, up, down, jump ya fire, enter). Pause button se khel roka ja sakta hai, aur sound mute button se band hota hai. Mute ki setting device par yaad rehti hai.

Mirza ke saath keyword badalne ke liye `src/keywords.js` dekhein. Naam badalne ke liye `src/mirza.js` mein `LANGUAGE_NAME` ek hi jagah hai.

## Kya ban chuka hai aur kya nahi

Ban chuka hai: lexer, parser, resolver (naam aur typo ke "Did you mean" ke saath), bytecode compiler, stack VM jis mein har run ka step budget hai, game API (drawing, keys, pointer, seeded random, save hua best score, beep, shake), `for` loop aur `range`, `frameCount`, record aur replay, aur do dialects. Naya: records (`{ x: 1, y: 2 }`, field ke saath), scenes (`scene`, `enter`, `every frame`, `when key`, `switch`), standard helpers (`clamp`, `distance`, `inside`, timers), text ki grid se sprites (`sprite`, `drawSprite`, `tileAt`), animated sprites ke frames (`animSprite`, `drawFrame`, `animFrame`), aur named sounds (`sound("coin")`).

Naya: particles (`burst`, `particleCount`), jo scene ke andar chhote dhabbe banate hain aur seeded random se replay ke saath match karte hain. Playground par touch pad, pause button, aur mute ki setting jo yaad rehti hai. Maze runner example bhi hai, dono dialects mein.

Naya: JavaScript backend (`src/jsbackend.js`), jo har example par VM ke barabar nateeja deta hai (frame by frame test). Aur ek HTML file wala export (`bin/export.js`), jis ki teen games `exports/` mein hain. Tafseel `docs/EXPORT.md` mein.

Abhi nahi hai: asli browser, phone aur sound par test (playground sirf Node mein parse aur DOM stubs se test hua hai, awaaz kabhi suni nahi gayi), aur frame rate ka measurement. Tafseeli list `docs/ROADMAP.md` mein hai.

Pass 13 (tez aur sahi): VM aur JS backend dono tez kiye. Kam se kam numbers is machine par Node mein, frames per second: brick-breaker VM 9189 se 17000, JS 16165 se 34000. Coins VM 25647 se 43000, JS 34064 se 72000. Maze VM 59231 se 103000, JS 80047 se 129000. Kuch chhote workloads (jaise function calls ya sprite draw) mein VM par farq chhota ya naape mein shor hai, tafseel `docs/ROADMAP.md` mein. Accuracy ke liye `tests/fuzz.test.js` mein random aur hath se likhe programs VM aur JS backend par chalte hain aur nateeja milaate hain. Is se do asli bug mile aur theek hue (budget error ki jagah, aur step ginti). Ab tests 854 hain. Phone ya browser par frame rate nahi naapa gaya, wo aap ke test se hi pata chalega.

Speed ka measure: `node bin/bench.js`. Ye aap ki machine par chalta hai aur jo numbers aate hain wahi dikhata hai. Browser ya phone par ye test nahi hua.

## Portals (game sites par daalna)

Teen example games ki portal-ready zips `exports/portal/` mein hain, har ek mein `index.html` top par hai, aur har game ke store text ke draft (Hinglish aur English) saath hain. `node bin/portal-pack.js` inhe dobara banata hai.

- `node bin/export.js examples/coins.mg out.zip --portal itch`: itch.io ke liye zip (`crazygames` aur `generic` bhi hain)
- `node bin/portal-check.js out.zip --portal itch`: PASS, WARN aur FAIL lines. FAIL ho to pehle use theek karein
- Page par focus jaane se game ruk jati hai, awaaz pehle tap ke baad shuru hoti hai, aur page scroll nahi hota
- Game mein `reportGameOver(score)` aur `adBreak()` likhe ja sakte hain. Page par `window.MirzaHooks` khali hai, jo chahein wahan jorein. Koi SDK bundle nahi hota

Upload abhi nahi hua. Woh aap ki haan ke baad hoga. Sites ke rules aur sizes `docs/PORTALS.md` mein hain, jin mein se kuch rules unverified hain.

## Docs

- `docs/LANGUAGE.md`: zaban ke words, types, functions aur error messages
- `docs/GAME-API.md`: game ke built-in functions
- `docs/HOW-IT-WORKS.md`: andar ka pipeline, bytecode aur record/replay
- `docs/EXPORT.md`: game ko ek HTML file mein kaise export karein
- `docs/PORTALS.md`: game sites par daalne ki tayyari, sizes aur checklist
- `docs/TELEGRAM.md`: Telegram par games kholne ke liye BotFather ke steps (Mini App menu button, optional bot)
- `docs/ROADMAP.md`: kya baaki hai
