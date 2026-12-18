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

## Standard helpers

- `clamp(v, lo, hi)`: v ko lo aur hi ke beech rakhta hai.
- `min(a, b)`, `max(a, b)`, `abs(v)`
- `distance(ax, ay, bx, by)`: do points ke beech seedhi doori.
- `inside(px, py, x, y, w, h)`: point rectangle ke andar hai ya nahi. Click ya touch check karne ke liye.
- `timerSet(name, frames)`: naam wala timer shuru karta hai, jo itne frames ke baad khatam hota hai. Ek hi naam ke timer ko dobara set kar sakte hain.
- `timerLeft(name)`: timer ke baaki frames. Jo timer kabhi set nahi hua, uske 0 frames hain.
- `timerDone(name)`: yes jab timer khatam ho gaya ho (ya set hi na hua ho).
- `currentScene()`: us scene ka naam jo abhi screen par hai, jaise `"play"`. Scene na ho to khali text.

Timer ke liye `frameCount()` ki zaroorat nahi, `timerSet` aur `timerDone` kaafi hain.

## Scenes ya screens

Screens ke liye `scene` use karein, jo LANGUAGE.md mein Scenes mein likha hai. Scene ke andar `enter`, `every frame`, `when key` aur `when touch` likhe jaate hain, aur `switch naam` se screen badalti hai. Puraane tareeke ke liye ek variable `screen` bhi rakh sakte hain, jiski value `"title"`, `"play"` ya `"over"` ho. Poori misaal `examples/dodge.mg` mein hai (ye purane tareeke se likhi hai), aur Roman Urdu mein `examples/ur/dodge.mgur` mein.

## Sound, save, shake

- `beep(frequency, milliseconds)`: sound. Browser mein na ho to kuch nahi hota.
- `saveBest(n)`: best score save karta hai, sirf agar naya zyada ho. `bestScore()`: save hua best score.
- `shake(amount)`: screen hilti hai (zyada se zyada 12). Reduced motion settings mein kuch nahi hota.

## Randomness aur replay

Random numbers seed se banay jaate hain, to same seed par same numbers aate hain. Har frame ka input record ho sakta hai aur replay ho sakta hai. Replay ka result original run ke saath match karta hai (test mein check hota hai).
