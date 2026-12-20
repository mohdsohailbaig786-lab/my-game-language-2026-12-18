# Roadmap: kya ho chuka, kya baaki hai

## Ho chuka

- Lexer, parser, resolver, bytecode compiler, stack VM, budget aur depth limit
- English aur Roman Urdu dialects (`.mg`, `.mgur`)
- Game API: drawing, keys, pointer, hit, near, seeded random, saved best score, beep, shake, lists
- Record aur replay, deterministic seed
- Examples: snake (English aur Roman Urdu), catch (English aur Roman Urdu), dodge (English aur Roman Urdu)
- `for naam in list` loop (English `for ... in`, Roman Urdu `dohrao ... mein`), `range(from, to)`, `frameCount()`
- Dodge ke tests: title, steering, screen badalna, meteor takrana aur score, restart, record aur replay, dono dialects ka barabar hona
- Snake ke tests: steering, khana khane par lamba hona aur score, deewar aur apne aap se takrana, record aur replay, aur dono dialects ka barabar hona
- Tests: `npm test` (lexer, parser, runtime, game API, replay, loops, snake aur dodge in dono dialects)
- Browser playground page (`web/index.html`), Space key ke saath
- Records: `{ x: 1, y: 2 }`, field padhna aur likhna, galat field par "Did you mean" ka hint
- Scenes: `scene`, `enter`, `every frame`, `when key`, `when touch`, aur `switch` se screen badalna (English `scene/enter/switch`, Roman Urdu `manzar/dakhil/badlo`)
- Standard helpers: `clamp`, `min`, `max`, `abs`, `distance`, `inside`, aur timers (`timerSet`, `timerLeft`, `timerDone`), `currentScene`
- Sprites: text ki grid se (`sprite`, `drawSprite`, `spriteWidth`, `spriteHeight`, `tileAt`)
- Named sounds: `sound("coin")` jaise 8 tayyar effects, galat naam par friendly error
- Shooter example (English aur Roman Urdu): title, khel, game over, lives, best score, cooldown, aur record/replay
- Coin hop example (English aur Roman Urdu): records, plateform par kood, animated sprites, particles, sounds, 6 sikke ka jeet wala screen, teen zindagiyan, game over; tests dono dialects mein
- Shooter test: jahaz ka dushman se takrana (zindagi ghatna, dushman hatna, sound)
- Tests ab 299 hain (`npm test`), jin mein shooter, coin hop aur maze dono dialects mein chalte hain
- Particles: `burst(x, y, color, count, life)` aur `particleCount()`, scene ke andar, cap ke saath (60 per burst, 300 kul), seeded random se replay ke saath same, dono dialects mein
- Sprite animation: `animSprite` (2 se 16 frames, khali line se alag), `drawFrame`, `animFrame(s, every)`, `spriteFrames`, dono dialects mein
- Roman Urdu ke error messages (`.mgur` mein): error, "Did you mean" aur warnings Roman Urdu mein, line aur column wahi; `.mg` mein English. Jis message mein Roman Urdu na ho, wo English mein hi aata hai
- Playground par touch pad (left, right, up, down, jump ya fire, enter), pause button, aur sound mute jo device par yaad rehta hai. Keyboard aur touch dono ek hi raste se jaate hain. `web/controls.js` mein, Node mein test hota hai (14 tests)
- JavaScript backend: `src/jsbackend.js` Mirza program ko JavaScript mein badalta hai, aur `src/jsload.js` use chalata hai. Dono dialects, records, scenes, lists, sprites, sounds, particles aur timers ke saath. Har example (`examples/` aur `examples/ur/`) par differential test: VM aur JS ek hi seed aur ek hi scripted keys par, har frame par globals, scene, draw aur sound calls, aur error ki line aur column barabar
- `bin/export.js`: ek hi self-contained HTML file (inline JS, canvas, touch pad, pause, mute, koi CDN ya bahar ka request nahi). `exports/` mein coin-hop, space-shooter aur maze-runner ki files hain, aur `docs/EXPORT.md` mein tareeqa likha hai. Har export page Node DOM stub par 300 frame chalti hai bina error ke, aur test karta hai ke committed files taaza build se milti hain
- Tests ab 321 hain (`npm test`)
- Maze runner example (English `examples/maze.mg` aur Roman Urdu `examples/ur/maze.mgur`): teen maze, har maze mein gems jama karke exit tak jana, ghosts jo corridor mein chalte hain, teen zindagiyan, safe time, game over, jeet wali screen, saved best score. Tests: gem ka score, deewar, ghost se zindagi jaana, safe time, game over aur restart, maze badalna, teeno maze ka jeet (score 340), touch se shuru, record aur replay, aur dono dialects ka ek hi state par khatam hona. Har maze ka raasta ek BFS solver se test hota hai (asli game ke map par)
- Single-file export ke options: `--portal generic|itch|crazygames` aur `--zip` (zip mein `index.html` top par). Sirf Node built-ins, koi library nahi
- Page ka wiring: canvas size ke saath shape rakhta hai, page scroll nahi hota, arrow aur space keys page nahi hilate, right-click menu band, focus jaane par pause aur wapas aane par resume (player ka khud ka pause nahi chhedta), awaaz pehle tap ke baad, mute ka lehaz, storage fail ho to memory, aur saaf error screen
- Portal hooks (`window.MirzaHooks`): gameplay start aur stop, game over aur optional ad break. Default mein sab khali hai, koi SDK bundle ya download nahi. Game mein `reportGameOver(score)` aur `adBreak()`
- `bin/portal-check.js`: ek export ya zip ko PASS, WARN aur FAIL lines mein check karta hai (size, bahar ke links, scroll, canvas, touch, focus, awaaz, storage, zip ka `index.html` aur path ki limits)
- `exports/portal/` mein teen portal zips (har ek mein sirf `index.html`), aur har game ke store text ke draft (Hinglish aur English, title, chhota tafseel, controls). Drafts sirf draft hain, kahin post nahi hue
- `docs/PORTALS.md`: har site ki tayyari, sizes, aur upload se pehle ka checklist (itch.io aur CrazyGames ke docs padhe gaye, Newgrounds, Poki aur GameJolt unverified)
- Tests ab 377 hain (`npm test`)
- Loop control: `break` aur `continue` (English `break`/`continue`, Roman Urdu `bahar`/`aage`), `while` aur `for` dono mein, VM aur JS backend par barabar. Loop ke bahar ya function ke andar jo loop ke bahar ho, to error
- Naye helpers: `popLast`, `removeAt`, `contains`, `sort`, `shuffle` (lists), `textLength`, `join` (text), `floor`, `ceil`, `round`, `sqrt`, `sin`, `cos` (math). Dono dialects aur JS backend par test hue hain
- Naya example: tile-pick (English `examples/tile-pick.mg` aur Roman Urdu `examples/ur/tile-pick.mgur`), JS backend ke frame-by-frame test mein shamil
- `bin/bench.js`: is machine par compile, check, loop aur frame rate ke numbers. Ye numbers ek hi machine ke hain, har run par thoda farq aata hai
- Exports (`exports/`) aur portal zips taaza kiye gaye, kyunke compiled runtime badal gaya
- Tile-pick ka export (`exports/tile-pick.html`), portal zip aur store text draft bhi hain
- Tests ab 408 hain (`npm test`)
- Naye built-in naam (`sort`, `join`, `floor` waghera) reserved hain. Purane programs jo inhi naamon ke variable rakhte hain, unhe naam badalna hoga

## Pass 9
- Naya example Sky Hop (platformer, 3 levels) dono dialects mein, scripted replay test ke saath, aur export + portal zip + store text draft
- `const` (Roman Urdu `pakka`) aur `sign` helper, dono dialects aur JS backend par test hue hain
- Playground mein galti ab line, column, source line aur caret ke saath dikhti hai, aur dropdown mein saare examples hain
- Ye sab sirf Node mein test hua hai. Asli browser ya phone par Sky Hop ka jump, touch ya frame rate abhi nahi dekha gaya

## Pass 10
- Naya example Brick Breaker (English `examples/brick-breaker.mg` aur Roman Urdu `examples/ur/brick-breaker.mgur`): paddle, teen level, teen zindagiyan, saved best score. Dono dialects ke headless tests hain, aur JS backend ka frame-by-frame test bhi hai
- Export (`exports/brick-breaker.html`), portal zip aur Hinglish aur English store text draft bhi hain. Portal par kuch upload nahi hua
- Playground dropdown mein Brick Breaker dono languages mein hai
- Tests ab 462 hain (`npm test`)
- Ye sab sirf Node mein test hua hai. Asli browser ya phone par Brick Breaker ka paddle, touch, sound ya frame rate abhi nahi dekha gaya

## Pass 11: Telegram
- `telegram/index.html`: games ka hub page (phone-first, vw/vh sizing, viewport meta). Har export (`exports/`) ki list, Roman Urdu ka ek line ka tafseel, aur game ek frame mein khulti hai, "Wapas" button ke saath. Telegram ka script optional hai: Telegram ke bahar bhi page chalti hai. Telegram ready, expand, disableVerticalSwipes, theme ke rang aur BackButton ke calls hain, purane client par bhi page nahi tootta
- `telegram/bot.js`: chhota bot (`/start` mein "Khel shuru karein" web_app button, `/games` mein list aur links, `/help`). Sirf Node ke built-in, token sirf env var `TELEGRAM_BOT_TOKEN` se, kabhi chhapta nahi. Optional hai: menu button bina server ke bhi kaam karta hai
- `docs/TELEGRAM.md`: BotFather ke steps Roman Urdu mein (bot banana, menu button, /newapp optional, bot.js optional, token leak par /revoke)
- Tests: hub ke tests (har export listed, koi bahar ka link nahi siwaye Telegram script ke, viewport aur vw/vh, Node mein click aur Wapas ka flow ek nakli page par) aur bot ke tests (messages aur buttons, bina network ke)
- `--portal telegram` option nahi banaya gaya (zaroori nahi tha; hub ke liye export files wahi hain)
- Ye sab sirf Node mein test hua hai. Asli Telegram, Telegram ke andar Mini App, phone ya asli browser par iframe mein game ka touch, awaaz ya size abhi nahi dekha gaya. Bot ne kisi asli chat mein jawab nahi diya, aur koi bot ya token nahi banaya gaya
- Tests ab 538 hain (`npm test`)

## Pass 12: game polish
- Shooter (phone par): touch ki position ab canvas ke border ko chhod kar lee jati hai. Ungli ya pointer uthne par, ya page se bahar jaane par, woh atak nahi jata. Drag ke dauran page scroll, zoom ya select nahi hota. Ek ungli se pad aur dusri se drag ab alag chalte hain. Ungli rakhne par goli khud chalti hai
- Shooter ka khel aasan kiya: ships dheere aate hain aur dheere girte hain, spawn ka gap pehle 50 frame hai, aur takrane ke edges thode maaf hain. Teen zindagiyan barkarar hain. Title aur game over par Space bhi chalta hai
- Shooter start screen par "Touch aur drag se chalayein" aur "Ungli rakhein, auto goli" ka hint hai, aur Urdu game over par bhi best score save hota hai
- Page se bahar jaane par koi key ya ungli atki nahi rehti. Focus pause par picture ko chhoo kar khel wapas chalu hota hai (player ka khud rokna nahi badalta)
- Snake: title screen ("Tap to start"), game over par sound aur score, aur ek tap ya Enter se dobara khel. Arrow key se bhi shuru hota hai
- Catch: title screen, HUD par Best, dots ki raftaar 5 par ruk jati hai, game over par sound, aur game over ki line chhoti ki gayi
- Dodge: game over par sound, ulka ki raftaar 6 par ruk jati hai, aur game over ki line mein touch bhi likha hai
- Maze ka HUD aur Tile Pick ki game over line chhoti ki gayi, taaki 320 px mein fit hon
- Har example ki har fixed text line ab 320 px ke picture mein fit hoti hai, dono dialects mein. Ek test (`tests/text-fit.test.js`) ye check karta hai
- Exports dobara bane: Coin Hop, Space Shooter, Maze Runner, Tile Pick, Sky Hop, Brick Breaker. Portal zips aur Space Shooter ka store text bhi nayi controls line ke saath bane
- Snake, Catch aur Dodge ka koi export nahi hai, isliye woh Telegram hub mein nahi hain. Woh sirf example files hain aur unke tests Node mein chalte hain
- Ye sab sirf Node mein test hua hai. Headless browser is environment mein nahi chal saka, aur Telegram ya phone par kuch nahi dekha gaya. Touch, iframe, awaaz, game over ki sound, aur text ka asli screen par size abhi test nahi hua

- Tests ab 586 hain (`npm test`)

## Pass 13: tez aur sahi

Ye numbers is machine par Node (v22) mein `node bin/bench.js` se naape gaye. Draw calls ek nakli host par jaate hain, yani sirf logic. Phone ya browser par ye nahi naapa gaya. Har run mein thoda upar neeche hota hai, isliye numbers kam se kam ke taur par likhe hain. Frames per second, pehle se baad:

| Example | VM pehle | VM baad | JS pehle | JS baad |
|---|---|---|---|---|
| brick-breaker | 9189 | 17000 | 16165 | 34000 |
| coins | 25647 | 43000 | 34064 | 72000 |
| shooter | 24640 | 44000 | 33465 | 58000 |
| sky-hop | 38010 | 63000 | 45343 | 75000 |
| maze | 59231 | 103000 | 80047 | 129000 |
| tile-pick | 107255 | 127000 | 169088 | 272000 |

- Is machine par numbers har run mein bahut upar neeche hote hain (tile game VM 54000 se 76000, JS 114000 se 171000), isliye neeche ranges likhi hain
- Tile game bina key ke, frames per second: VM 51568 se 54000 aur 76000 ke beech, JS 115595 se 114000 aur 171000 ke beech. Yani JS mein farq is run mein saaf nahi tha, VM mein thoda behtar
- Chhote workloads (pehle, ab), VM: list loop 10402 se 12000 aur 18000 ke beech. Record fields 31000 se 44000. Function calls 8544 se 9000 aur 12000 ke beech. Text 53502 se 69000. Particles 127605 se 215000 aur 237000 ke beech. Sprite draw 194220 se 124000 aur 221000 ke beech (shor, pakka farq nahi kah sakte)
- Chhote workloads (pehle, ab), JS: list loop 20540 se 55000 aur 59000 ke beech. Record fields 68000 se 97000. Function calls 68361 se 108000 aur 159000 ke beech. Text 110143 se 176000. Particles 127623 se 210000 aur 287000 ke beech. Sprite draw 281838 se 245000 aur 323000 ke beech (shor)
- Sach baat: sab se pakka sudhaar example games mein aur JS ke function calls, list aur record mein hai. VM par function calls aur sprite draw mein farq chhota ya naape mein shor hai
- Kya badla: VM ke frames lists mein rakhe jaate hain, number ka hisaab seedha hota hai, records ek hi shape se banate hain. JS backend mein number ke operators seedhe likhe jaate hain, har record shape ka constructor hai, aur game ke functions ek baar check hokar tez closures ban jaate hain. Tick aur particles naye lists nahi banate

Accuracy ke liye `tests/fuzz.test.js` aaya. Isme ek seeded generator random programs banata hai (dono dialects mein) aur VM aur JS backend ko ek doosre se milata hai: prints, globals aur error (text, line, col). Yani 150 random programs, 60 random programs jo bahut der chalte hain, aur hath se likhe edge cases (int aur float math, divide, negative modulo, text compare, list aur record alias, break aur continue, recursion, short circuit, sort, clamp) aur 16 galtiyan jinke error line, col aur friendly text English aur Urdu dono mein check hote hain.

- Bug mila aur theek hua: "step bahut lamba chal gaya" error ki jagah VM aur JS mein alag thi (JS col 1 batata tha). Ab dono andar wale loop ki line aur col batate hain, ya loop ke bahar statement ki
- Bug mila aur theek hua: JS backend ka step ginna VM se alag tha (if else, `and` aur `or` ka short circuit, function ka bina return ke khatam hona, break aur continue). Isse ek ginti ke andar kam ya zyada iterations chalte the. Ab har cheez barabar ginti hai
- Jo barabar nahi ho sakta: JS ek statement ka poora kharch pehle kaat leta hai, VM har step par. Agar budget statement ke beech khatam ho to ek print ka farq ho sakta hai. Isliye "bahut lamba" wale random tests mein error aur line milti hain aur prints mein ek line ka farq maaf hai. Aise random programs mein functions nahi rakhe gaye, kyunki function ke andar budget khatam hone par ginti kuch step alag aa sakti hai. Function wale ye cases abhi hath se kam check hue hain
- Exports (Brick Breaker, Coin Hop, Maze Runner, Space Shooter, Sky Hop, Tile Pick) aur portal zips dobara bane
- Phone par asli frame rate abhi bhi aap ke test se hi pata chalega

- Tests ab 854 hain (`npm test`)

## Pass 14: chhote sudhaar, hints aur built-in

Chhote, sach mein chalne wale sudhaar. Har sudhaar ka apna commit hai, aur har ek ka test ya doc line hai.

- Naye built-in (tests/pass14-builtins.test.js mein har ek VM aur JS backend par chalta hai): `average`, `largest`, `smallest` (list ke numbers), `countOf` (list mein value kitni baar hai), `filledList` (ek value se bhari list), `trim`, `startsWith`, `endsWith` (true ya false), `repeatText`, `toNumber` (khali ya ghalat text par error), `toText`, `pi`, `radians`, `degrees`, `chance` (seeded random se), `between` (dono sire shamil). `docs/GAME-API.md` mein inki line hai
- Naye hints (tests/pass14-hints.test.js): `class`, `import`, `export`, `try`, `catch`, `throw`, `do`, `async`, `typeof`, `new` (statement aur call ke andar), `this`, `Object`, `JSON`, `Array`, `parseInt`, `parseFloat`, `String`, `setTimeout`, `!==`, bina naam ka `fn`, aur C jaise `for (;;)` loop. Har ek ka error ab seedha batata hai ki Mirza mein kya likhein
- `startsWith` aur `endsWith` true ya false dete hain, taake `if` ke saath seedha chalein
- Tests ab 891 hain (`npm test`). Exports aur portal zips runtime badalne par dobara bane

## Pass 15: chhote built-in aur hints

Chhote, sach mein chalne wale sudhaar. Har sudhaar ka apna commit hai, aur har ek ka test ya doc line hai.

- Naye built-in (tests/pass15-builtins.test.js mein har ek VM aur JS backend par chalta hai, aur galat input par dono bhasha mein error): `replaceText`, `containsText`, `letterAt`, `padLeft` (text), `tan`, `log` (numbers), `randFloat` (seeded random se decimal), `copyList`, `sliceList`, `insertAt`, `swapAt` (list), `fixed` (decimal digits). `docs/GAME-API.md` mein inki line hai
- `sign(v)` ki line `docs/GAME-API.md` mein pehle nahi thi. Ab `tests/docs-api.test.js` har built-in ke liye check karta hai ki docs mein naam mojood ho
- Naye hints (tests/pass15-hints.test.js): `random`, `alert`, `Date`, `document`, `window`, `require`. Har ek ka error ab seedha batata hai ki Mirza mein kya likhein. `let window = 3` jaisi normal naam wali values abhi bhi chalti hain
- Tests ab 918 hain (`npm test`). Exports aur portal zips runtime badalne par dobara bane

Abhi kami: `Date.now()` par hint nahi chalta. Parser pehle method call par ruk jata hai, is liye ek aam parser error aata hai.

## Abhi nahi hua (ya sirf kuch hissa)

- Asli browser, phone aur frame rate par test. Playground page aur `exports/` ki HTML files sirf Node mein parse aur DOM stubs se test hui hain, kisi asli browser mein nahi khuli. Is project ke test environment mein asli browser ka test nahi chal saka
- Sound ko asli speaker par sunna. Sirf oscillator ke calls test hote hain, awaaz kabhi suni nahi gayi
- Maze example ke ghosts ka asli khel mein balance (kitna mushkil hai) ka faisla abhi nahi hua, sirf test chalta hai
- Portal upload: koi bhi site par upload ya submit nahi hua. Yeh aap ki haan, aur site par aap ke account ke saath hoga
- CrazyGames ka SDK bundle nahi kiya gaya (rule hai ke koi third-party SDK bundle ya fetch nahi hoga). Full launch ke liye SDK aap ko khud jorna hoga
- Newgrounds, Poki aur GameJolt ke current rules poore nahi padhe gaye (docs/PORTALS.md mein unverified likha hai)
- Telegram: asli Telegram ya phone par hub page, Mini App ka iframe, touch controls, awaaz, aur bot ka jawab test nahi hua. Bot aur menu button ke liye BotFather ke steps aap ko khud karne hain (`docs/TELEGRAM.md`)

## Agla kaam

1. Asli browser mein playground aur `exports/` ki files ka test (game chalna, touch pad, mute, pause, awaaz)
2. Phone aur browser par frame rate (abhi `bin/bench.js` sirf is machine ke numbers deta hai) aur bade games ke liye budget ka hisaab
3. Portal upload: sirf aap ki haan ke baad, site ke current rules padh kar, aur account aap ka
