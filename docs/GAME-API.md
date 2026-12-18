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
- `print(value)`: output ki line.

## Sound, save, shake

- `beep(frequency, milliseconds)`: sound. Browser mein na ho to kuch nahi hota.
- `saveBest(n)`: best score save karta hai, sirf agar naya zyada ho. `bestScore()`: save hua best score.
- `shake(amount)`: screen hilti hai (zyada se zyada 12). Reduced motion settings mein kuch nahi hota.

## Randomness aur replay

Random numbers seed se banay jaate hain, to same seed par same numbers aate hain. Har frame ka input record ho sakta hai aur replay ho sakta hai. Replay ka result original run ke saath match karta hai (test mein check hota hai).
