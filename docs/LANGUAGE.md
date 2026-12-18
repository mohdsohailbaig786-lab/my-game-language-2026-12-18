# Mirza zaban

## Statements

- `let naam = value`: naya variable. Top par banaya gaya naam poore program mein chalta hai, block ke andar sirf us block mein.
- `naam = value`: purani variable ko nayi value dena.
- `if shart { ... } else if shart { ... } else { ... }`
- `while shart { ... }`
- `fn naam(a, b) { ... }`: sirf file ke top par. `return value` se value wapas milti hai.
- `when start { ... }`, `when key "Enter" { ... }`, `when touch { ... }`, `every frame { ... }`: game ke events.
- Ek line par sirf function call akela ho sakta hai, jaise `print(1)`.

Semicolon nahi chahiye. Nayi line ya naya keyword agla statement shuru karta hai.

## Value ki kisme

- Number: `1`, `2.5`
- Text: `"hello"`, escape ke saath `\n` aur `\t`
- Yes/no: `true` / `false` (Roman Urdu mein `sach` / `jhoot`)
- List: `newList()`, phir `push`, `at`, `setAt`, `size`, `removeLast`

## Operators

- Arithmetic: `+ - * / %`. Text ke saath `+` text jod deta hai.
- Comparison: `== != < <= > >=`. `<` jaise operators sirf numbers ya do texts par.
- Logic: `and`, `or`, `not` (Roman Urdu: `aur`, `ya`, `nahi`). `and` aur `or` right side ko tab hi chalate hain jab zaroorat ho.

Shart mein sirf yes/no chalta hai. `if 5 { }` ek friendly error deta hai.

## Dialects

- English: `.mg`
- Roman Urdu: `.mgur`. Keywords: `rakho` (let), `kaam` (fn), `agar` (if), `warna` (else), `jabtak` (while), `wapas` (return), `sach`, `jhoot`, `aur`, `ya`, `nahi`, `jab` (when), `har` (every), `shuru` (start). `likho` print ka dusra naam hai. Game functions ke naam English mein hi rehte hain.

## Errors

Har error mein line aur column aata hai. Naam ki galti par "Did you mean" aata hai, jaise `scroe` par `score`. Bina use hui value par warning aati hai, par chalta sab kuch rehta hai. Names jo `_` se shuru hon unke liye warning nahi aati.

## Limits

Ek run (main code, ek function ki call, ya ek event handler) ko 200000 steps milte hain. Is se zyada hone par "runs too long" ka message aata hai. Functions 200 level tak ek doosre ke andar ja sakte hain.
