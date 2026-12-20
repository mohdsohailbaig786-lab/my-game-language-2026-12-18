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

## Lists, text aur math

- `popLast(list)`: aakhri value nikal kar wapas deti hai, list ek chhoti ho jati hai. Khali list par error.
- `removeAt(list, i)`: position `i` ki value nikal kar wapas deti hai, aur list se hata deti hai. Position list se bahar ho to wahi message aata hai jo `at` ka hai.
- `contains(list, v)`: yes ya no. Numbers, texts aur records ke liye chalta hai.
- `indexOf(list, v)`: `v` pehli baar jis position par hai (pehli position 0). Nahi mili to `-1`. Numbers, texts aur records ke liye chalta hai.
- `sort(list)`: list khud badalti hai. Numbers chhote se bade tarteeb mein, texts alphabet mein. Numbers aur texts ka mix ho to error.
- `shuffle(list)`: list khud random tarteeb mein karti hai. Ek hi seed par ek hi tarteeb banti hai, to replay same rehta hai.
- `join(list, sep)`: numbers ya texts ki list ko `sep` ke saath ek text banati hai. Records wali list par error.
- `textLength(text)`: text mein characters ki ginti.
- `floor(n)`, `ceil(n)`, `round(n)`: decimal number ko neeche, upar, ya qareeb ke poore number par le jata hai.
- `sqrt(n)`: square root. Manfi number par error.
- `sin(n)`, `cos(n)`: radian mein.
- `pow(a, b)`: `a` ko `b` ki power tak. `pow(2, 10)` ka matlab 1024.
- `lerp(a, b, t)`: `a` aur `b` ke beech ka point. `t` 0 par `a`, 1 par `b` hota hai. `t` 0.5 ho to beech mein.
- `atan2(y, x)`: point (x, y) ka angle radian mein, `-pi` se `pi` tak. Game mein direction nikalne ke liye.
- `wrap(v, lo, hi)`: `v` ko `lo` aur `hi` ke beech ghuma deta hai. `wrap(12, 0, 10)` ka matlab 2. `hi` `lo` se bada hona chahiye.
- `upper(s)`: text ko bade (capital) letters mein. `upper("abc")` ka matlab "ABC".
- `lower(s)`: text ko chhote letters mein. `lower("MiRzA")` ka matlab "mirza".
- `sum(list)`: list ke sab numbers ka jod. Khali list ka jod 0 hai. Sirf numbers ki list chalti hai.
- `reverse(list)`: list ko ulta kar deta hai (list khud badal jati hai). Pehli value akhri ho jati hai.
- `pickRandom(list)`: list mein se ek value random chun kar deta hai. Khali list par error.
- `average(list)`: numbers ki list ka average (ausat). Khali list ya numbers ke alawa value wali list par error.
- `largest(list)`: numbers ki list mein sab se bada number. Khali list ya numbers ke alawa value wali list par error.
- `smallest(list)`: numbers ki list mein sab se chhota number. Khali list ya numbers ke alawa value wali list par error.
- `countOf(list, v)`: list mein `v` kitni baar aaya hai, us ki ginti. Numbers aur texts ke liye sahi chalta hai.
- `filledList(n, v)`: `v` ki `n` copies wali nayi list. `n` 0 se 100000 ke beech poora number hona chahiye, warna error. Numbers aur texts ke liye best hai.
- `trim(s)`: text ke aage aur peeche ke khali space hata deta hai. `trim("  hi  ")` ka matlab "hi".
- `startsWith(s, p)`: text `s` `p` se shuru hota hai to yes, warna no. `if` mein seedha use hota hai.
- `endsWith(s, p)`: text `s` `p` par khatam hota hai to yes, warna no. `if` mein seedha use hota hai.
- `repeatText(s, n)`: text `s` ko `n` baar jod kar ek text. `n` 0 se 1000 ke beech poora number hona chahiye, warna error.
- `toNumber(s)`: number wale text ko number banata hai, jaise "42" se 42. Number na ho to error.
- `toText(v)`: kisi bhi value ko text bana deta hai, jaise `toText(4) + "px"` ka matlab "4px".
- `pi()`: pi ki value (3.14159...). `atan2` aur angles ke saath kaam aata hai.
- `radians(d)`: degree ko radian mein badalta hai. `radians(180)` ka matlab pi ke barabar.
- `degrees(r)`: radian ko degree mein badalta hai. `degrees(pi())` ka matlab 180.
- `chance(p)`: `p` ke hisaab se yes ya no. `chance(0.25)` ka matlab 25 percent yes. `p` 0 se 1 ke beech ho.
- `between(v, lo, hi)`: `v` `lo` aur `hi` ke beech ho (dono included) to yes, warna no.
- `sign(v)`: number ka nishan. Positive ho to 1, manfi ho to -1, aur 0 ho to 0.

- `replaceText(s, old, to)`: text `s` mein `old` ki har jagah `to` likh deta hai. `replaceText("a-b-c", "-", "+")` ka matlab "a+b+c". `old` khali nahi ho sakta.
- `containsText(s, part)`: agar text `s` mein `part` ho to yes (true), warna no (false). `containsText("hello", "ell")` ka natija true hai.
- `tan(v)`: angle v (radian mein) ka tangent. `sin` aur `cos` ki tarah kaam karta hai.
- `randFloat(lo, hi)`: lo se hi tak koi bhi number (decimal bhi). `randInt` sirf poore number deta hai. `hi` `lo` se chhota nahi ho sakta.
- `copyList(l)`: list ki nakal (copy) banata hai. Nakal mein push ya setAt karne se asal list nahi badalti.
- `insertAt(l, i, v)`: list ki position `i` par `v` daal deta hai, baaki items aage khisak jate hain. `i` 0 se list ke size tak ho sakta hai (size par matlab aakhir mein).
- `swapAt(l, i, j)`: list ki do positions ki cheezein aapas mein badal deta hai. Dono positions list ke andar honi chahiye.
- `fixed(v, digits)`: number ko itne decimal digits tak likhta hai, jaise `fixed(3.14159, 2)` ka matlab "3.14". Digits 0 se 10 ke beech hone chahiye.
- `log(v)`: natural logarithm (base e). v 0 ya usse kam nahi ho sakta. `log(1)` ka natija 0 hai.
- `sliceList(l, from, to)`: list ka ek hissa nayi list mein deta hai. `from` se `to` se pehle tak ki cheezein milti hain (to wali position shamil nahi). Asal list nahi badalti.
- `letterAt(s, i)`: text `s` ka harf position `i` par (0 se shuru). `letterAt("abc", 1)` ka matlab "b". Position text se bahar ho to error aata hai.
- `padLeft(s, n, fill)`: text `s` ko bayen taraf se `fill` harf (ek harf) se bhar kar `n` lambai tak lata hai. `padLeft("7", 3, "0")` ka matlab "007". Agar text pehle hi `n` se lamba ho to wo waisa hi rehta hai.

Ye sab naam built-in hain (`docs/LANGUAGE.md` mein reserved naamon ki list dekhein).

## Scenes ya screens

Screens ke liye `scene` use karein, jo LANGUAGE.md mein Scenes mein likha hai. Scene ke andar `enter`, `every frame`, `when key` aur `when touch` likhe jaate hain, aur `switch naam` se screen badalti hai. Puraane tareeke ke liye ek variable `screen` bhi rakh sakte hain, jiski value `"title"`, `"play"` ya `"over"` ho. Poori misaal `examples/dodge.mg` mein hai (ye purane tareeke se likhi hai), aur Roman Urdu mein `examples/ur/dodge.mgur` mein.

## Sound, save, shake

- `beep(frequency, milliseconds)`: ek sada sur. Browser mein na ho to kuch nahi hota.
- `sound(naam)`: ek tayyar sound effect. Naam ye hain: `"coin"`, `"jump"`, `"shoot"`, `"hit"`, `"explode"`, `"win"`, `"over"`, `"click"`. Galat naam par friendly error aata hai, chahe sound chale ya na chale. Sound ke sur aapas mein ek ke baad ek chalte hain, aur beech ka khamosh waqfa bhi rakha jaata hai.
- `saveBest(n)`: best score save karta hai, sirf agar naya zyada ho. `bestScore()`: save hua best score.
- `shake(amount)`: screen hilti hai (zyada se zyada 12). Reduced motion settings mein kuch nahi hota.

## Sprites aur tiles

Sprite ek chhoti si tasveer hoti hai jo program ke andar text ki lines se banti hai. Image file ki zaroorat nahi.

- `sprite(grid, colors)`: sprite banata hai aur uska number deta hai (pehla 0, phir 1, aur aage). `grid` text hai jisme har line ek row hai, lines ke beech `\n` likhein. Har akshar ek rang hai, jo `colors` record mein us naam se likha ho. Dot `.` ka matlab khali jagah hai, wahan kuch nahi banta. `colors` ka field ka naam ek hi akshar ho sakta hai.
- `drawSprite(s, x, y, scale)`: sprite ko `x` aur `y` par banata hai. `scale` se har akshar ka size badhta hai (kam se kam 1).
- `spriteWidth(s)`, `spriteHeight(s)`: sprite ke akshar kitne column aur row mein hain.
- `animSprite(grid, colors)`: ek sprite jis ke do ya zyada frames (tasveeren) hain. Har frame ek alag grid hai, aur frames ke beech ek khali line likhein. Sab frames ka size ek jaisa hona chahiye, aur 16 frames tak ho sakte hain. Ye bhi sprite ka number deta hai.
- `drawFrame(s, f, x, y, scale)`: sprite ka frame number `f` banata hai. Number ghoomta hai, to 4 frames ke sprite par `f` 4 ho to frame 0 aur -1 ho to aakhri frame.
- `animFrame(s, every)`: kaun sa frame abhi dikhana hai. Har `every` frames par agla frame aata hai, aur aakhir mein wapas pehla. `every` 1 ya usse zyada hona chahiye. Jaise `drawFrame(s, animFrame(s, 6), x, y, 2)`.
- `spriteFrames(s)`: sprite mein kitne frames hain.
- `sprite` ek hi tasveer ke liye hai. Agar usme khali line ho, to friendly error aata hai aur `animSprite` use karne ko kaha jata hai.
- `drawSprite` aur `tileAt` animated sprite ka pehla frame use karte hain.

- `tileAt(s, col, row)`: us khane ka rang text mein deta hai, jaise `"red"`. Dot ya grid ke bahar ho to khali text `""`. Tile map ya takra-ne ki jaanch ke liye kaam aata hai.

```
let ship = sprite("..a..\n.aaa.\naaaaa", { a: "#38bdf8" })
drawSprite(ship, 100, 300, 3)
```

- Sprite (aur animated sprite) ek baar upar banayein, `every frame` ke andar nahi. Ek game mein 500 se zyada sprite nahi ban sakte, aur ek sprite mein 64 se zyada akshar ya row nahi ho sakti.
- Rows ki lambai ek jaisi honi chahiye. Agar nahi, to friendly error mein row ka number aata hai.
- `colors` record mein har akshar ka rang text mein hona chahiye, jaise `"red"`.
- Browser mein na ho canvas, to `drawSprite` kuch nahi banata, lekin galti ki jaanch phir bhi hoti hai.

## Particles (chhote dhabbe)

Dhabbe ek jagah se nikalne wale chhote rang ke nishan hain. Image ki zaroorat nahi.

- `burst(x, y, color, count, life)`: `x` aur `y` par `count` dhabbe banata hai, jo `color` ke hain aur `life` frames tak rehte hain. Har dhabba random simt aur raftar se nikalta hai, phir neeche girta hai aur life khatam hone par ghayab ho jata hai.
- `particleCount()`: abhi zinda dhabbon ki ginti.
- `count` 60 se zyada ho to 60 hi bante hain. Ek saath 300 se zyada dhabbe nahi hote, is liye frame ka time kam rehta hai. `life` 120 frames se zyada ho to 120 hi hoti hai, aur 1 se kam ho to 1.
- Dhabbe us scene ke hain jis mein bane hain. Nayi scene par jaane se purane sab dhabbe khatam ho jate hain.
- Dhabbe har frame ke aakhir mein game ke upar banate hain.
- Dhabbon ki raftar seeded random se aati hai, to same seed aur same keys par wahi dhabbe bante hain, aur replay bhi wahi rehta hai.
- Reduced motion ki setting mein dhabbe nahi dikhte, lekin game ka hisaab wahi rehta hai.

```
scene play {
  when key "Space" {
    burst(pointerX(), pointerY(), "gold", 12, 30)
  }
}
```

## Portals: game over aur ad break

- `reportGameOver(score)`: game over par score ko page ke `gameOver` hook tak bhejta hai. Number hona chahiye. Page par hook na ho to kuch nahi hota, game chalti rehti hai. Game over scene mein `saveBest(score)` ke baad likhna achha hai
- `adBreak()`: page ke `adBreak(done)` hook ko bulata hai, aur game tab tak ruki rehti hai jab tak page `done()` na kahe. Game ki state nahi badalti, is liye replay wahi rehta hai. Hook na ho to kuch nahi hota

Dono names builtin hain, is liye inhe variable ka naam nahi bana sakte (jaise `let adBreak = 1` galat hai).

## Randomness aur replay

Random numbers seed se banay jaate hain, to same seed par same numbers aate hain. Har frame ka input record ho sakta hai aur replay ho sakta hai. Replay ka result original run ke saath match karta hai (test mein check hota hai).
