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

Teen games pehle se `exports/` folder mein hain:
- `exports/coin-hop.html`
- `exports/space-shooter.html`
- `exports/maze-runner.html`

## Export file kaise kholein

Bas file par double click karein, ya browser mein file kholein. Repo ko GitHub Pages par dekhna ho to link se bhi khul sakti hai.

## Ek zaroori baat

Yeh export sirf is project ke andar test hua hai, Node mein, ek DOM ke nakli (stub) setup par. Asli browser mein yeh file abhi nahi kholi gayi, aur awaaz (sound) abhi kisi ne suni nahi hai. Phone par kaisi chalti hai, woh bhi abhi check nahi hua.

## CrazyGames ya doosre portals par upload

Agar game kisi portal par daalni ho, jaise CrazyGames, to uski apni shartein aur checks hote hain. Uske liye us portal par developer account chahiye hota hai, aur upload se pehle unki guidelines padh kar khud check karna hota hai. Is project se woh account ya approval apne aap nahi milti.
