# Game ko ek HTML file mein export karna

Yeh file batati hai ke Mirza game ko ek hi HTML file mein kaise banayein, jo koi bhi browser mein khol sake.

## Export file kya hoti hai

Ek HTML file mein game ka code, khel ka engine, canvas, touch buttons aur sab kuch andar hota hai. Koi alag file nahi chahiye, aur koi internet request nahi hoti. File ko kisi bhi folder mein rakh sakte hain, ya kisi ko bhej sakte hain.

Is file mein yeh cheezein hain:
- Screen (canvas) par game chalti hai
- Touch buttons: left, right, up, down, jump ya fire, aur enter
- Pause button, aur sound on ya off (yeh setting device par yaad rehti hai)
- Keyboard ke keys bhi kaam karte hain

## Export kaise karein

Repo ke folder mein yeh command chalayein (Node 18 ya us se naya chahiye):

```
node bin/export.js examples/coins.mg exports/coin-hop.html --title "Coin Hop"
```

- Pehla naam game ki file hai (`.mg` English, `.mgur` Roman Urdu)
- Doosra naam output file ka hai. Agar na dein to game ki file ke saath `.html` lag jata hai
- `--title` se page ka naam set hota hai
- `--portal generic|itch|crazygames`: page ke meta tag mein portal ka naam likhta hai. `itch` aur `crazygames` ke saath zip bhi banti hai
- `--zip`: page ko zip mein dalta hai, jis ke top par `index.html` hai. Naam ke aakhir mein `.zip` lagta hai

## Page ka rawaiya (behaviour)

- Canvas screen ke saath chhota ya bada hota hai, aur 320 x 400 ka shape rakhta hai. Iframe mein bhi chalti hai
- Keyboard ke arrow keys, space, Enter aur Page keys page ko nahi hilate. Mouse wheel, touch drag aur right-click menu band hain
- Tab ya window se focus jaye to game pause ho jati hai. Wapas aane par game resume hoti hai, lekin agar player ne khud pause kiya tha to nahi
- Awaaz tab tak nahi shuru hoti jab tak player pehli baar screen ko tap ya koi key na dabaye. Mute ki setting ka lehaz hota hai
- Best score ki storage band ho (jaise private browsing mein) to game memory mein chalti hai, aur ruki nahi
- Koi game error aaye to saaf message dikhta hai, aur stack ya file ke naam nahi dikhte

## Portal hooks

Page mein ek khali block hai, `<script id="portal-hooks">`. Usmein `window.MirzaHooks` ke functions likhe ja sakte hain:
- `gameplayStart()`: khel shuru ya wapas shuru hone par
- `gameplayStop()`: khel ruk jaye (pause, focus jana, game over)
- `gameOver(score)`: game program mein `reportGameOver(score)` lagne par
- `adBreak(done)`: game program mein `adBreak()` lagne par. `done()` ko call karna zaroori hai, warna game ruk jati hai. Kuch der baad (60 seconds tak) game khud chal padti hai

Sab khali hain, to kuch nahi hota. Koi third-party SDK is project mein bundle ya download nahi hota.

## Check karna

Export ko upload se pehle check karein:

```
node bin/portal-check.js exports/coin-hop.html --portal crazygames
node bin/portal-check.js exports/portal/coin-hop.zip --portal itch
```

Har line PASS, WARN ya FAIL hai. WARN ka matlab sochna hai, FAIL ka matlab theek karna. Zips `node bin/portal-pack.js` se banti hain.

Teen games pehle se `exports/` folder mein hain:
- `exports/coin-hop.html`
- `exports/space-shooter.html`
- `exports/maze-runner.html`

## Export file kaise kholein

Bas file par double click karein, ya browser mein file kholein. Repo ko GitHub Pages par dekhna ho to link se bhi khul sakti hai.

## Ek zaroori baat

Yeh export sirf is project ke andar test hua hai, Node mein, ek DOM ke nakli (stub) setup par. Asli browser mein yeh file abhi nahi kholi gayi, aur awaaz (sound) abhi kisi ne suni nahi hai. Phone par kaisi chalti hai, woh bhi abhi check nahi hua.

## CrazyGames ya doosre portals par upload

Agar game kisi portal par daalni ho, jaise CrazyGames, to uski apni shartein aur checks hote hain. Uske liye us portal par developer account chahiye hota hai, aur upload se pehle unki guidelines padh kar khud check karna hota hai. Is project se woh account ya approval apne aap nahi milti. Sizes aur har site ka checklist `docs/PORTALS.md` mein hai.
