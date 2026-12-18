# Game API

Canvas ka size 320 x 400 hai. Sab functions ka naam English mein hai, aur har function ko sahi number of values chahiye. Galat type par friendly error milta hai.

## Drawing

- `clear(color)`: poori screen ko rang se bharta hai.
- `rect(x, y, w, h, color)`
- `circle(x, y, radius, color)`
- `text(message, x, y, color)`

Rang text mein dein, jaise `"#38bdf8"` ya `"white"`.

## Input

- `keyDown("ArrowLeft")`: yes jab key dabi ho. Har frame chalne wali cheezon ke liye.
- `when key "Enter" { }`: sirf press par.
- `pointerX()`, `pointerY()`, `pointerDown()`: touch ya mouse.
- `when touch { }`: har nayi press par.

## Helpers

- `hit(ax, ay, aw, ah, bx, by, bw, bh)`: do rectangles mili hain ya nahi.
- `near(ax, ay, bx, by, r)`: do points r ke andar hain ya nahi.
- `rand()`: 0 se kam aur 1 se kam ka number. `randInt(lo, hi)`: dono shaamil.
- `ease(a, b, t)`: a se b tak smooth move, t 0 se 1 tak.
- `newList()`, `push(list, v)`, `at(list, i)`, `setAt(list, i, v)`, `size(list)`, `removeLast(list)`
- `range(from, to)`: numbers ki list, `from` se `to` tak (`to` shaamil nahi). `range(1, 4)` ka matlab 1, 2, 3. Ek baar mein 100000 se zyada numbers nahi bante. Ise `dohrao` loop ke saath use karein.
- `frameCount()`: game shuru hone se ab tak chale frames ki ginti. Timer ke liye use hota hai, jaise `if frameCount() - last >= 45 { }`.
- `print(value)`: output ki line.

## Screens (ek pattern)

Mirza mein alag screens ka built-in feature nahi hai. Ek variable `screen` rakhein, jiski value `"title"`, `"play"` ya `"over"` ho. `every frame` mein game sirf tab chalayein jab `screen == "play"` ho, aur draw ko screen ke hisab se badlein. Poori misaal `examples/dodge.mg` mein hai, aur Roman Urdu mein `examples/ur/dodge.mgur` mein.

## Sound, save, shake

- `beep(frequency, milliseconds)`: sound. Browser mein na ho to kuch nahi hota.
- `saveBest(n)`: best score save karta hai, sirf agar naya zyada ho. `bestScore()`: save hua best score.
- `shake(amount)`: screen hilti hai (zyada se zyada 12). Reduced motion settings mein kuch nahi hota.

## Randomness aur replay

Random numbers seed se banay jaate hain, to same seed par same numbers aate hain. Har frame ka input record ho sakta hai aur replay ho sakta hai. Replay ka result original run ke saath match karta hai (test mein check hota hai).
