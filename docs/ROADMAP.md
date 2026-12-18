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
- Tests ab 258 hain (`npm test`), jin mein shooter aur coin hop dono dialects mein chalte hain
- Particles: `burst(x, y, color, count, life)` aur `particleCount()`, scene ke andar, cap ke saath (60 per burst, 300 kul), seeded random se replay ke saath same, dono dialects mein
- Sprite animation: `animSprite` (2 se 16 frames, khali line se alag), `drawFrame`, `animFrame(s, every)`, `spriteFrames`, dono dialects mein
- Roman Urdu ke error messages (`.mgur` mein): error, "Did you mean" aur warnings Roman Urdu mein, line aur column wahi; `.mg` mein English. Jis message mein Roman Urdu na ho, wo English mein hi aata hai

## Abhi nahi hua (ya sirf kuch hissa)

- JavaScript mein compile karne wala backend, aur uske differential tests
- Asli browser, phone aur frame rate par test (abhi sirf headless test hua hai)
- Sound ko asli speaker par sunna (abhi sirf oscillator ke calls test hote hain)

## Agla kaam

1. Asli browser mein playground ka test (game chalna, Space, awaaz)
2. Frame rate ka measurement aur bade games ke liye budget ka hisaab
