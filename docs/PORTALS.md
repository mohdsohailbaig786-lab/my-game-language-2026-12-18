# Game portals par game daalne ki tayyari

Yeh file batati hai ke Mirza ki games ko game sites (itch.io, CrazyGames, Newgrounds, Poki, GameJolt) ke liye kaise tayyar karein. Yahan sirf tayyari hai. Kisi site par upload ya submit abhi nahi hua hai, aur woh aap ki haan ke bina nahi hoga.

Ek zaroori baat pehle: site ke rules badalte rehte hain. Har site par upload se pehle uske apne help ya guidelines page ko khud padhein. Jahan yeh file kuch likhti hai aur aap ko yaqeen na ho, wahan "check the site's current rules" samjhein.

## Kya tayyar hai

- `exports/portal/` mein teen zips hain, har game ke liye: `coin-hop.zip`, `space-shooter.zip`, `maze-runner.zip`. Har zip mein sirf `index.html` hai, jo top par hai.
- Har game ke saath store text ki draft file hai (`-store-text.txt`), Hinglish aur English mein: title, chhota tafseel, aur controls.
- `--portal` option: `node bin/export.js game.mg out.html --portal itch` (ya `crazygames`, `generic`).
- Portal hooks: page par `window.MirzaHooks` ki jagah hai jis mein gameplay start, gameplay stop, game over aur ad break ke functions likhe ja sakte hain. Default mein sab kuch khali hai, koi SDK bundle ya download nahi hota.
- Check karne ke liye: `node bin/portal-check.js exports/portal/coin-hop.zip --portal itch`. Yeh PASS, WARN ya FAIL lines deta hai.

## Har page par kya hota hai

Page ek hi HTML file hai. Usmein koi bahar ka link nahi: koi script, style ya font bahar se nahi aata. Page mein yeh baatein hain:
- Canvas screen ke saath size badalta hai, aur shape 320 x 400 par rehti hai
- Page scroll nahi hota, aur arrow keys, space aur page keys se page nahi hilta
- Right-click menu band hai
- Jab tab ya window se focus jata hai, game pause ho jati hai, aur wapas aane par game resume nahi hoti jab tak player khud Enter na dabaye (pehle se pause kiya ho to wahi rehta hai)
- Awaaz sirf pehle tap ya key ke baad shuru hoti hai, aur mute ki setting ka lehaz hota hai
- Storage (best score) band ho to memory mein chalta hai, aur game nahi ruki
- Koi error aaye to saaf screen aati hai: "Game ruk gaya. Page reload karke phir se khelein." Stack ya file ke naam nahi dikhte

## Har site ke liye tayyari

### itch.io

Source: itch.io HTML5 docs, https://itch.io/docs/creators/html5 (padha gaya).
- Multi-file HTML game ko zip mein dena hota hai, aur zip ke top par `index.html` honi chahiye. Ek single HTML file bhi daal sakte hain.
- Zip ke andar 1,000 files tak, har path 240 characters tak, aur kul 500 MB tak (ek file 200 MB tak).
- Sirf relative paths. Hamari zip mein ek hi file hai, to yeh pura theek hai.
- Embed (page ke andar) aur click karke alag window mein khulne wala option dono hote hain. Fullscreen button ke liye click-to-launch behtar lag sakta hai.
- "Mobile friendly" ka option on karein, agar phone par test karna ho (phone par abhi test nahi hua).
- Auto-start par awaaz muted ho sakti hai. Yeh page ke tap wale rule se match karta hai.
- Upload ka kaam aap khud karein. Yeh file tayyar hai, upload nahi hua.

Zip banayein: `node bin/export.js examples/coins.mg coin-hop.zip --portal itch`

### CrazyGames

Source: CrazyGames requirements, https://docs.crazygames.com/requirements/intro/ (padha gaya).
- Pehli download (initial) 50 MB tak. Kul size 250 MB tak, aur agar SDK nahi to 50 MB tak. Files 1,500 tak.
- Full launch ke liye unka SDK chahiye: gameplay start event, game over, aur mute setting. Hamare page mein SDK nahi hai. Aap ko unka SDK khud jorna hoga, aur uski shart padhni hogi.
- Yeh project koi SDK bundle ya download nahi karta. Hooks ki jagah tayyar hai, bas unke functions ko `window.MirzaHooks` mein likhna hai.
- Zip ka format aur index file ka rule unke page par saaf nahi likha tha. Check karein ke current rule kya hai.
- Focus jaane par pause ka rule unke page par nahi likha. Hamara page yeh khud karta hai, woh behtar hai, lekin site ka current rule check karein.
- Portal-check CrazyGames par WARN dega ke SDK andar nahi hai. Yeh sahi hai.

### Newgrounds

Source: Newgrounds wiki, https://www.newgrounds.com/wiki/help-information/content-submission/games-and-movies. Yeh page is session mein seedha nahi khul saka (403), is liye yeh sirf search ke khulasay se hai: HTML5 game ka zip, jis ke top par `index.html` ho. Single HTML file bhi ho sakti hai. Yeh NOT verified; upload se pehle unka page khud khol kar check karein.

### Poki

Source: sirf search snippets. Developer guide mein size ka target lagbhag 8 se 10 MB likha dikha, aur ek third-party guide mein 8 MB se kam ka zikr tha. Official requirements page (sdk.poki.com/requirements) poora nahi khul saka. Yeh UNVERIFIED hai. Poki ke liye check karein: current size limit, SDK ka kaam, aur mobile support.

### GameJolt

Source: sirf forum ke quotes. HTML game ke zip mein `index.html` top par honi chahiye. Koi official docs nahi mile. Yeh UNVERIFIED hai. Upload se pehle unka current rule dekhein.

## Sizes ek nazar mein

| Cheez | Limit | Kis ne bataya |
|---|---|---|
| Single page (hamari file) | 66 KB tak (teen games) | hamara build |
| Hamara apna target | 8 MB | yeh project ka apna faisla hai, site ka rule nahi |
| CrazyGames pehli download | 50 MB | CrazyGames requirements page |
| CrazyGames kul size | 250 MB (SDK ke saath), 50 MB (bina SDK) | CrazyGames requirements page |
| itch.io files | 1,000 | itch.io HTML5 docs |
| itch.io path | 240 characters | itch.io HTML5 docs |
| itch.io kul size | 500 MB, ek file 200 MB | itch.io HTML5 docs |
| Poki | lagbhag 8 se 10 MB (unverified) | search snippets |

## Checklist: upload se pehle

1. `node tests/run-all.js` pass ho (is project ke andar)
2. `node bin/portal-check.js <zip ya html> --portal <site>` chalayein. Koi FAIL na ho
3. Store text (Hinglish aur English) ko apne shabd mein dekh lein. Koi wada na ho jo game mein na ho
4. Game ke controls ka text sahi ho (keyboard, phone par buttons)
5. Site ki current guidelines khud padhein, khaas kar size, zip format, SDK aur content rules
6. Phone aur asli browser par game khud khol kar dekhein. Yeh abhi nahi hua
7. Awaaz suni jaye. Yeh bhi abhi nahi hua
8. Account, title, thumbnail aur category site par khud bharein
9. Upload ke liye aap ki haan chahiye. Assistant ye kaam aap ke bina nahi karega

## Kya abhi test nahi hua

- Kisi bhi site par upload ya submit nahi hua
- Kisi asli browser, phone ya frame rate par nahi khula
- Awaaz kisi ne nahi suni
- SDK ka kaam (CrazyGames ya kisi aur ka) bundle nahi hua, is liye woh test nahi ho sakta

## Citations

- itch.io HTML5 docs: https://itch.io/docs/creators/html5 (padha gaya)
- CrazyGames requirements: https://docs.crazygames.com/requirements/intro/ (padha gaya)
- Newgrounds wiki: https://www.newgrounds.com/wiki/help-information/content-submission/games-and-movies (403, search khulasa)
- Poki: search snippets, official page nahi khula
- GameJolt: forum quotes, official docs nahi mile
