# Roadmap: kya ho chuka, kya baaki hai

## Ho chuka

- Lexer, parser, resolver, bytecode compiler, stack VM, budget aur depth limit
- English aur Roman Urdu dialects (`.mg`, `.mgur`)
- Game API: drawing, keys, pointer, hit, near, seeded random, saved best score, beep, shake, lists
- Record aur replay, deterministic seed
- Examples: snake (English aur Roman Urdu), catch (English aur Roman Urdu)
- Snake ke tests: steering, khana khane par lamba hona aur score, deewar aur apne aap se takrana, record aur replay, aur dono dialects ka barabar hona
- Tests: `npm test` (lexer, parser, runtime, game API, replay, snake in dono dialects)
- Browser playground page (`web/index.html`)

## Abhi nahi hua (ya sirf kuch hissa)

- JavaScript mein compile karne wala backend, aur uske differential tests
- Particles, timers, scenes
- Asli browser, phone aur frame rate par test (abhi sirf headless test hua hai)
- GitHub Pages par live playground
- Roman Urdu ke error messages (abhi English mein hain)
