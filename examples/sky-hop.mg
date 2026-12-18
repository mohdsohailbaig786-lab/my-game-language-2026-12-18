// Sky Hop: a small hopper jumps between sky platforms, collects coins and reaches the gold flag.
// Arrow keys move. Space or Up jumps. There are three levels. Falling off the bottom costs one
// life and puts you back at the start of the level. Lose all 3 lives and the game is over.
// Press Enter or touch to start, and again after the game ends.

let hopPic = sprite("..a..\n.aaa.\naaaaa\na.a.a", { a: "#38bdf8" })
let coinPic = animSprite("..yy..\n.yyyy.\nyyyyyy\n.yyyy.\n..yy..\n\n...yy.\n...yy.\n...yy.\n...yy.\n...yy.", { y: "#fde047" })

let level = 1
let platforms = newList()
let coins = newList()
let flag = { x: 0, y: 0, w: 20, h: 40 }
let startX = 20
let startY = 360
let player = { x: 20, y: 360, vy: 0, ground: true }
let score = 0
let lives = 3

// Adds one platform. y is its top edge.
fn addPlat(x, y, w) {
  push(platforms, { x: x, y: y, w: w })
}

// Adds one coin. Its box is 12 wide and 10 high, so y is the top of that box.
fn addCoin(x, y) {
  push(coins, { x: x, y: y, alive: true })
}

// Puts the platforms, coins and flag of level n in place, and moves the hopper to its start.
// Level 1 has a gap in the floor. Level 2 and 3 have no floor, so you must hop from one to the next.
fn loadLevel(n) {
  platforms = newList()
  coins = newList()
  if n == 1 {
    startX = 20
    startY = 360
    addPlat(0, 372, 120)
    addPlat(150, 372, 170)
    addPlat(40, 326, 70)
    addPlat(150, 290, 80)
    addPlat(240, 250, 70)
    addCoin(60, 310)
    addCoin(170, 274)
    addCoin(260, 234)
    addCoin(200, 356)
    flag = { x: 282, y: 210, w: 20, h: 40 }
  }
  if n == 2 {
    startX = 20
    startY = 348
    addPlat(0, 360, 90)
    addPlat(120, 330, 70)
    addPlat(220, 296, 80)
    addPlat(130, 262, 60)
    addPlat(20, 226, 80)
    addPlat(150, 196, 70)
    addPlat(240, 160, 70)
    addCoin(40, 344)
    addCoin(150, 314)
    addCoin(240, 280)
    addCoin(150, 246)
    addCoin(40, 210)
    flag = { x: 280, y: 120, w: 20, h: 40 }
  }
  if n == 3 {
    startX = 10
    startY = 356
    addPlat(0, 368, 70)
    addPlat(100, 340, 60)
    addPlat(200, 318, 50)
    addPlat(120, 282, 50)
    addPlat(140, 240, 60)
    addPlat(250, 276, 60)
    addPlat(262, 236, 50)
    addPlat(190, 196, 60)
    addPlat(110, 160, 60)
    addCoin(30, 352)
    addCoin(120, 324)
    addCoin(220, 302)
    addCoin(130, 266)
    addCoin(270, 260)
    addCoin(210, 180)
    flag = { x: 130, y: 120, w: 20, h: 40 }
  }
  respawn()
}

// Starts a whole new run: level 1, three lives, no score.
fn newGame() {
  level = 1
  score = 0
  lives = 3
  loadLevel(1)
  timerSet("banner", 90)
}

// Puts the hopper back at the start of the current level, standing on the floor or platform.
fn respawn() {
  player.x = startX
  player.y = startY
  player.vy = 0
  player.ground = true
}

// Arrow keys move left and right. The hopper stays on the screen.
fn move() {
  if keyDown("ArrowLeft") {
    player.x = player.x - 3
  }
  if keyDown("ArrowRight") {
    player.x = player.x + 3
  }
  player.x = clamp(player.x, 0, 305)
}

// Space or Up jumps, but only while the hopper stands on a platform.
fn jump() {
  if (keyDown("Space") or keyDown("ArrowUp")) and player.ground {
    player.vy = -11
    player.ground = false
    sound("jump")
  }
}

// Gravity pulls the hopper down. It lands on a platform only when its bottom was above the top
// of that platform before this step, so it never falls through one. Below the screen costs a life.
fn fall() {
  player.vy = min(player.vy + 1, 12)
  let oldBottom = player.y + 12
  player.y = player.y + player.vy
  player.ground = false
  if player.vy >= 0 {
    for p in platforms {
      if player.x + 15 > p.x and player.x < p.x + p.w and oldBottom <= p.y and player.y + 12 >= p.y {
        player.y = p.y - 12
        player.vy = 0
        player.ground = true
      }
    }
  }
  if player.y > 400 {
    lives = lives - 1
    sound("hit")
    shake(4)
    respawn()
  }
}

// Touching a coin takes it, gives 10 points, and makes a small burst of gold dots.
fn collect() {
  for c in coins {
    if c.alive and hit(player.x, player.y, 15, 12, c.x, c.y, 12, 10) {
      c.alive = false
      score = score + 10
      sound("coin")
      burst(c.x + 6, c.y + 5, "gold", 12, 30)
    }
  }
}

// True when the hopper touches the gold flag.
fn flagReached() {
  return hit(player.x, player.y, 15, 12, flag.x, flag.y, flag.w, flag.h)
}

// How many coins are still on the screen in this level.
fn coinsLeft() {
  let n = 0
  for c in coins {
    if c.alive {
      n = n + 1
    }
  }
  return n
}

// Says which way the flag is. sign() compares the flag with the hopper.
fn goalHint() {
  if sign(flag.x - player.x) > 0 {
    return "Flag is to the right"
  }
  return "Flag is to the left"
}

fn draw() {
  clear("#0f172a")
  for p in platforms {
    rect(p.x, p.y, p.w, 10, "#475569")
  }
  for c in coins {
    if c.alive {
      drawFrame(coinPic, animFrame(coinPic, 8), c.x, c.y, 2)
    }
  }
  rect(flag.x, flag.y, flag.w, flag.h, "#facc15")
  drawSprite(hopPic, player.x, player.y, 3)
  text("Level " + level + " of 3   Lives " + lives, 8, 20, "white")
  text("Score " + score + "   Best " + bestScore(), 8, 40, "white")
  text("Coins left " + coinsLeft(), 8, 60, "white")
  text(goalHint(), 8, 380, "#94a3b8")
  if timerLeft("banner") > 0 {
    text("Level " + level, 120, 180, "white")
  }
}

scene title {
  enter {
  }
  every frame {
    clear("#0f172a")
    text("Sky Hop", 110, 150, "white")
    text("Arrow keys move, Space jumps", 40, 190, "white")
    text("Reach the gold flag in 3 levels", 30, 215, "white")
    text("Enter or touch to start", 55, 240, "white")
  }
  when key "Enter" {
    switch play
  }
  when touch {
    switch play
  }
}

scene play {
  enter {
    newGame()
  }
  every frame {
    move()
    jump()
    fall()
    collect()
    draw()
    if flagReached() {
      score = score + 100
      sound("coin")
      if level == 3 {
        switch win
      } else {
        level = level + 1
        loadLevel(level)
        timerSet("banner", 90)
      }
    }
    if lives <= 0 {
      switch over
    }
  }
}

scene win {
  enter {
    saveBest(score)
    sound("win")
  }
  every frame {
    clear("#0f172a")
    text("You reached the flag on all 3 levels", 20, 150, "white")
    text("Score " + score, 100, 180, "white")
    text("Best " + bestScore(), 100, 200, "white")
    text("Enter or touch to play again", 30, 240, "white")
  }
  when key "Enter" {
    switch play
  }
  when touch {
    switch play
  }
}

scene over {
  enter {
    saveBest(score)
    reportGameOver(score)
    sound("over")
    shake(6)
  }
  every frame {
    clear("#0f172a")
    text("Game over", 100, 150, "white")
    text("Score " + score, 100, 180, "white")
    text("Best " + bestScore(), 100, 200, "white")
    text("Enter or touch to play again", 30, 240, "white")
  }
  when key "Enter" {
    switch play
  }
  when touch {
    switch play
  }
}
