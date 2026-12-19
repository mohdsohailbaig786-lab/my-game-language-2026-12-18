# Telegram par Mirza games

Yeh file batati hai ke Mirza ki games Telegram bot ke andar kaise khulein. Bot aur token aap khud BotFather se banayein. Token kisi ko dikhana ya bhejna nahi hai.

## Pehle ek baat

Games ka hub ek web page hai, jo GitHub Pages par chalta hai. Telegram mein bot ka "Menu button" is page ko khol deta hai. Iske liye koi server nahi chahiye.

Yeh page abhi kisi asli Telegram ya phone par test nahi hua. Pehli baar aap khud check karein. Agar kuch theek na lage to hum us ko dekh lein ge.

Hub ka pata (ye URL BotFather mein paste karna hai):

https://mohdsohailbaig786-lab.github.io/my-game-language-2026-12-18/telegram/index.html

## (a) Bot banayein

1. Telegram mein **@BotFather** kholen (blue tick wala official bot).
2. `/newbot` likhein.
3. Bot ka naam likhein, jaise `Mirza Games`.
4. Username likhein, jo `bot` par khatam hona chahiye, jaise `mirza_games_bot`. Agar yeh pehle se liya hua ho to koi aur naam lein.
5. BotFather ek **token** dega. Yeh password jaisa hai. Ise kisi ko na dikhayein aur chat mein paste na karein.

## (b) Menu button set karein (is se games khulti hain)

1. BotFather mein `/mybots` likhein.
2. Apna bot chunein.
3. **Bot Settings** chunein.
4. **Menu Button** chunein, phir **Configure menu button**.
5. Upar diya hua hub ka pata paste karein.
6. Button ka naam likhein, jaise `Games`.

Ab bot ke chat mein neeche wala button dabayein. Games ki list khul jaegi.

## (c) Mini App (optional)

Agar aap bot ke andar ek bade Mini App ka link chahte hain, to BotFather mein `/newapp` chalayein, apne bot ko chunein, aur wahi hub ka pata dein. Yeh zaroori nahi hai. Menu button se kaam chal jata hai.

## (d) Bot script (optional)

`telegram/bot.js` ek chhota script hai. Yeh `/start` ka message bhejta hai, jis mein "Khel shuru karein" ka button hai, aur `/games` aur `/help` ka jawab deta hai.

Yeh sirf optional hai. Iske liye ek computer chahiye jo chalta rahe, ya koi free hosting. Menu button (step b) bina kisi server ke kaam karta hai.

Chalane ke liye Node 18 ya naya chahiye. Token ko environment variable mein dein, file mein nahi:

```
TELEGRAM_BOT_TOKEN=apna_token node telegram/bot.js
```

Band karne ke liye Ctrl+C dabayein. Pata badalna ho to `MINI_APP_URL` bhi de sakte hain (https se shuru hona chahiye). Default wahi hub hai.

Script token ko kahin likhta ya dikhata nahi. Galti ka message bhi token chhupa kar aata hai.

## (e) Token ka khayal rakhein

- Token kisi ko na dein, screenshot mein bhi nahi, aur kisi chat mein paste na karein.
- Agar token leak ho gaya ho, BotFather mein `/revoke` likhein aur apna bot chunein. Naya token banega. Purana kaam nahi karega.
- Bot script chalane wale computer par token sirf us session ke environment mein rakhein.

## Ek nazar mein

| Cheez | Zaroori? | Kya karti hai |
|---|---|---|
| Bot banana (a) | haan | bot aur token dega |
| Menu button (b) | haan | bot ke neeche games ka button |
| /newapp (c) | nahi | bade app ka link |
| bot.js (d) | nahi | /start, /games, /help ke messages |

## Abhi kya test hua hai

- Hub page ke tests Node mein chalte hain: sab games listed hain, koi bahar ka link nahi (sirf Telegram ka script), phone sizing, aur click ka flow ek nakli page par.
- Bot ke tests bina network ke chalte hain: messages aur buttons sahi bante hain.
- Asli Telegram, phone ya browser mein kuch test nahi hua. Yeh aap ko khud check karna hoga.
