# Mirza zaban

## Statements

- `let naam = value`: naya variable. Top par banaya gaya naam poore program mein chalta hai, block ke andar sirf us block mein.
- `naam = value`: purani variable ko nayi value dena.
- `if shart { ... } else if shart { ... } else { ... }`
- `while shart { ... }`
- `for naam in list { ... }`: list ke har item par ek baar chalta hai, aur `naam` us item ki value hoti hai. Roman Urdu mein `dohrao naam mein list { ... }`. Loop ka `naam` sirf loop ke andar chalta hai, loop ke baad nahi milta. Loop har round mein list ki length dekhta hai, to loop ke andar us hi list mein `push` na karein. Nayi list banayein, jaise `examples/dodge.mg` mein.
- `break`: loop (`while` ya `for`) se abhi bahar nikalta hai. Roman Urdu mein `bahar`.
- `continue`: loop ki baaki body chhod kar agle round par jata hai. `for` loop mein agla item lekar chalta hai. Roman Urdu mein `aage`.
  `break` aur `continue` sirf loop ke andar chalte hain. Loop ke bahar, ya kisi function ke andar jo loop ke bahar likha ho, to error aata hai. Dono words ab zaban ke words hain, to inhe variable ka naam nahi bana sakte.
- `fn naam(a, b) { ... }`: sirf file ke top par. `return value` se value wapas milti hai.
- `when start { ... }`, `when key "Enter" { ... }`, `when touch { ... }`, `every frame { ... }`: game ke events.
- `player.x = value`: record ke field ki value badalna. Neeche Records dekhein.
- `scene naam { ... }`: ek screen. Uske andar `enter { }`, `every frame { }`, `when key "X" { }`, `when touch { }` likhe jate hain. Neeche Scenes dekhein. Roman Urdu mein `manzar naam { ... }`.
- `switch naam`: dusri screen par jaana. Roman Urdu mein `badlo naam`. Ye us block ke khatam hone par hota hai jisme `switch` likha hai.
- Ek line par sirf function call akela ho sakta hai, jaise `print(1)`.

Semicolon nahi chahiye. Nayi line ya naya keyword agla statement shuru karta hai.

## Value ki kisme

- Number: `1`, `2.5`
- Text: `"hello"`, escape ke saath `\n` aur `\t`
- Yes/no: `true` / `false` (Roman Urdu mein `sach` / `jhoot`)
- List: `newList()`, phir `push`, `at`, `setAt`, `size`, `removeLast`
- Record: `{ x: 10, y: 20 }`. Field ko `player.x` se padhte hain, aur `player.x = 5` se badalte hain.

## Records

Record ek group hai jisme naam ke saath values hoti hain, jaise player ki x aur y. Use `let player = { x: 10, y: 20 }` se banayein.

- Field padhne ke liye dot lagayein: `player.x`. Field ke andar field bhi ho sakta hai: `ship.pos.x`.
- Field badalne ke liye: `player.x = player.x + 5`.
- Record ek hi copy hota hai. `let b = player` ke baad `b` aur `player` ek hi record hain, to `b.x = 1` se `player.x` bhi badal jaata hai.
- Fields fixed hain. Jo field record banate waqt nahi likha, use na padhein aur na badlein. Aisa karne par friendly error aata hai, aur agar naam milta-julta ho to "Did you mean" bhi aata hai.
- Ek record mein same naam ka field do baar nahi ho sakta.
- `print(player)` record ko `{ x: 10, y: 20 }` jaisa dikhata hai.

Roman Urdu mein bhi yehi likhte hain: `rakho player = { x: 10, y: 20 }`.

## Scenes

Scene ek screen hai, jaise title, play aur gameover. Har scene ke andar wo events hote hain jo sirf usi scene ke chalte waqt chalte hain.

```
let score = 0

scene title {
  enter {
    print("title")
  }
  when key "Enter" {
    switch play
  }
}

scene play {
  enter {
    score = 0
  }
  every frame {
    score = score + 1
  }
  when key "Enter" {
    switch over
  }
}

scene over {
  enter {
    print("over")
  }
}
```

- File mein sabse pehla scene apne aap shuru hota hai, aur us ka `enter` block chalta hai.
- `enter` block har us waqt chalta hai jab us scene mein aana hota hai. Ek scene mein ek hi `enter` ho sakta hai.
- `switch naam` us block ke khatam hone par agle scene par le jaata hai, jisme wo likha hai. Us event ke baaki blocks purani screen ke liye the, to wo chhod diye jaate hain.
- File ke top par likhe `when` aur `every frame` sab screens par chalte hain. Scene ke andar wale sirf us scene mein chalte hain.
- `when start` scene ke andar nahi likh sakte. Wo file ke top par hi hota hai.
- Do scenes ka naam ek hi nahi ho sakta. `switch` mein jo naam hai wo koi scene hona chahiye, warna friendly error aata hai.
- Scenes aapas mein ek doosre ko bahut baar switch karte rahen to program ruk jaata hai, aur message aata hai ki screens ek doosre par bar bar badal rahi hain.

Roman Urdu keywords: `manzar` (scene), `dakhil` (enter), `badlo` (switch). `jab` aur `har` waise hi rehte hain.

## Operators

- Arithmetic: `+ - * / %`. Text ke saath `+` text jod deta hai.
- Comparison: `== != < <= > >=`. `<` jaise operators sirf numbers ya do texts par.
- Logic: `and`, `or`, `not` (Roman Urdu: `aur`, `ya`, `nahi`). `and` aur `or` right side ko tab hi chalate hain jab zaroorat ho.

Shart mein sirf yes/no chalta hai. `if 5 { }` ek friendly error deta hai.

## Dialects

- English: `.mg`
- Roman Urdu: `.mgur`. Keywords: `rakho` (let), `kaam` (fn), `agar` (if), `warna` (else), `jabtak` (while), `dohrao` (for), `mein` (in), `wapas` (return), `sach`, `jhoot`, `aur`, `ya`, `nahi`, `jab` (when), `har` (every), `shuru` (start), `manzar` (scene), `dakhil` (enter), `badlo` (switch). `bahar` (break) aur `aage` (continue) bhi. `likho` print ka dusra naam hai. Game functions ke naam English mein hi rehte hain.

## Errors

Har error mein line aur column aata hai, jaise `(line 2, column 7)`. Ye sirf likhne ki galti par nahi, chalne ke waqt ki galti par bhi aata hai.

Misal: agar list mein wo position nahi hai jo aap maang rahe hain, to `print(at(xs, 3))` par ye message aata hai:

`"at" position 3 is outside the list (its size is 0) (line 2, column 7)`

Column us function ke naam ki jagah se aata hai jise aapne call kiya. Loop mein agar list ki jagah number ho, to column `for` ya `dohrao` par dikhta hai.

Naam ki galti par "Did you mean" aata hai, jaise `scroe` par `score`. Bina use hui value par warning aati hai, par chalta sab kuch rehta hai. Names jo `_` se shuru hon unke liye warning nahi aati.

`.mgur` (Roman Urdu) program ki galti, "Did you mean" aur warning Roman Urdu mein aati hain, jaise:

`"scor" pehle define nahi hua (line 2, column 7)` aur neeche `Kya aap ka matlab "score" tha?`

Line aur column dono mein wahi rehte hain. `.mg` (English) program ki galti English mein hi aati hai. Jis message ka Roman Urdu version abhi nahi hai, wo English mein aata hai.

## Naam jo pehle se built-in hain

Ye naam game ke built-in functions hain: `popLast`, `removeAt`, `contains`, `sort`, `shuffle`, `textLength`, `join`, `floor`, `ceil`, `round`, `sqrt`, `sin`, `cos`, `sign`. Inhe `let` variable ya `fn` ke naam ke taur par nahi le sakte, aur error aata hai. Record field (`p.sort`) aur function ke parameter (`fn f(sqrt)`) par ye rok nahi lagti. Agar koi purana program inhi naamon ka variable ya `fn` rakhta hai, to usay naya naam dein.

## const

`const g = 2` (Roman Urdu `pakka g = 2`) ek aisi value hai jo baad mein badli nahi ja sakti. Dobara assign karne par error aata hai.

## Limits

Ek run (main code, ek function ki call, ya ek event handler) ko 200000 steps milte hain. Is se zyada hone par "runs too long" ka message aata hai. Functions 200 level tak ek doosre ke andar ja sakte hain.
