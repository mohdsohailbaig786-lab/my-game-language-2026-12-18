# Mirza zaban

## Statements

- `let naam = value`: naya variable. Top par banaya gaya naam poore program mein chalta hai, block ke andar sirf us block mein.
- `naam = value`: purani variable ko nayi value dena.
- `if shart { ... } else if shart { ... } else { ... }`
- `while shart { ... }`
- `for naam in list { ... }`: list ke har item par ek baar chalta hai, aur `naam` us item ki value hoti hai. Roman Urdu mein `dohrao naam mein list { ... }`. Loop ka `naam` sirf loop ke andar chalta hai, loop ke baad nahi milta. Loop har round mein list ki length dekhta hai, to loop ke andar us hi list mein `push` na karein. Nayi list banayein, jaise `examples/dodge.mg` mein.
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
- Roman Urdu: `.mgur`. Keywords: `rakho` (let), `kaam` (fn), `agar` (if), `warna` (else), `jabtak` (while), `dohrao` (for), `mein` (in), `wapas` (return), `sach`, `jhoot`, `aur`, `ya`, `nahi`, `jab` (when), `har` (every), `shuru` (start). `likho` print ka dusra naam hai. Game functions ke naam English mein hi rehte hain.

## Errors

Har error mein line aur column aata hai, jaise `(line 2, column 7)`. Ye sirf likhne ki galti par nahi, chalne ke waqt ki galti par bhi aata hai.

Misal: agar list mein wo position nahi hai jo aap maang rahe hain, to `print(at(xs, 3))` par ye message aata hai:

`"at" position 3 is outside the list (its size is 0) (line 2, column 7)`

Column us function ke naam ki jagah se aata hai jise aapne call kiya. Loop mein agar list ki jagah number ho, to column `for` ya `dohrao` par dikhta hai.

Naam ki galti par "Did you mean" aata hai, jaise `scroe` par `score`. Bina use hui value par warning aati hai, par chalta sab kuch rehta hai. Names jo `_` se shuru hon unke liye warning nahi aati.

## Limits

Ek run (main code, ek function ki call, ya ek event handler) ko 200000 steps milte hain. Is se zyada hone par "runs too long" ka message aata hai. Functions 200 level tak ek doosre ke andar ja sakte hain.
