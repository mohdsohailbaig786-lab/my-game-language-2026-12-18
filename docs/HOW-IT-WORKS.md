# Andar kaise kaam karta hai

Pipeline paanch steps mein hai, har step ek alag file mein:

1. `src/lexer.js`: text ko tokens mein todta hai. Har token ki line aur column hoti hai.
2. `src/parser.js`: tokens se syntax tree banata hai. Expressions ke liye Pratt (precedence climbing) parser hai.
3. `src/resolver.js`: scopes dekhta hai, har variable ko slot deta hai, undefined naam aur galat argument count par error deta hai, aur warnings jama karta hai.
4. `src/compiler.js`: tree ko bytecode mein badalta hai. Har instruction ek teen cheezon ki list hai `[op, a, b]`, aur har instruction ki source line alag list mein hoti hai, taa ke error sahi line par dikhe.
5. `src/vm.js`: stack machine. Har run ka apna step budget hai, to `while true {}` page ko freeze nahi karta.

Operators ka matlab `src/ops.js` mein ek hi jagah hai. VM bhi wahin se call karta hai, to aage kisi aur backend mein bhi same matlab rahega.

## Game loop

`src/game.js` mein fixed step hai: 1000 / 60 milliseconds. Browser ka `requestAnimationFrame` loop accumulator ke saath fixed steps chalata hai (`startLoop`). Har step pehle jama hua input leta hai, phir `key`, `touch` aur `frame` events chalate hain.

## Record aur replay

`game.record()` har step ka input save karta hai: keys, touches, held keys aur pointer. `replayGame()` (`src/mirza.js`) usi seed par game banata hai aur wahi input dobara chalata hai. Random numbers seed se aate hain, is liye result same rehta hai.
