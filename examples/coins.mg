// Coin hop: a small character jumps between platforms and collects the coins.
// Arrow keys move. Space or Up jumps. A bug walks along the floor, and if it touches you
// you lose one life and go back to the start for a short safe time. Collect all 6 coins to win.
// You have 3 lives. The best score is kept on this device.
// Press Enter or touch to start, and again after the game ends.

let coinPic = animSprite("..yy..\n.yyyy.\nyyyyyy\n.yyyy.\n..yy..\n\n...yy.\n...yy.\n...yy.\n...yy.\n...yy.", { y: "#fde047" })
let playerPic = sprite("..a..\n.aaa.\naaaaa\na.a.a", { a: "#38bdf8" })
let walkPic = animSprite("bbbbb\nbbbbb\nb.b.b\n.b.b.\n\nbbbbb\nbbbbb\nb.b.b\nb...b", { b: "#f87171" })

let platforms = newList()
push(platforms, { x: 0, y: 372, w: 320 })
push(platforms, { x: 20, y: 322, w: 90 })
push(platforms, { x: 210, y: 322, w: 90 })
push(platforms, { x: 110, y: 272, w: 100 })
push(platforms, { x: 20, y: 222, w: 90 })
push(platforms, { x: 210, y: 222, w: 90 })

let player = { x: 150, y: 360, vy: 0, ground: true }
let coins = newList()
let walkers = newList()
let score = 0
let lives = 3

// Puts the character back on the floor, with a short safe time so the bug cannot hit again at once.
fn respawn() {
  player.x = 150
  player.y = 360
  player.vy = 0
  player.ground = true
  timerSet("safe", 90)
}

// Starts a new game: all coins back, the bug on the floor, three lives.
fn reset() {
  coins = newList()
  for p in platforms {
    push(coins, { x: p.x + 40, y: p.y - 16, alive: true })
  }
  walkers = newList()
  push(walkers, { x: 290, y: 360, dir: -1 })
  score = 0
  lives = 3
  respawn()
}

// Arrow keys move left and right. The character stays on the screen.
fn move() {
  if keyDown("ArrowLeft") {
    player.x = player.x - 3
  }
  if keyDown("ArrowRight") {
    player.x = player.x + 3
  }
  player.x = clamp(player.x, 0, 305)
}

// Space or Up jumps, but only while the character stands on a platform.
fn jump() {
  if (keyDown("Space") or keyDown("ArrowUp")) and player.ground {
    player.vy = -11
    player.ground = false
    sound("jump")
  }
}

// Gravity pulls the character down. It lands on a platform only when its bottom was above
// the top of that platform before this step, so it never falls through one.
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

// The bug walks along the floor and turns around at the walls. Touching it costs one life,
// and the character goes back to the start.
fn walk() {
  for w in walkers {
    w.x = w.x + w.dir
    if w.x < 0 or w.x > 305 {
      w.dir = 0 - w.dir
    }
    if timerDone("safe") and hit(player.x, player.y, 15, 12, w.x, w.y, 15, 12) {
      lives = lives - 1
      sound("hit")
      shake(4)
      burst(player.x + 7, player.y + 6, "red", 14, 25)
      respawn()
    }
  }
}

// How many coins are still on the screen.
fn coinsLeft() {
  let n = 0
  for c in coins {
    if c.alive {
      n = n + 1
    }
  }
  return n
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
  for w in walkers {
    drawFrame(walkPic, animFrame(walkPic, 12), w.x, w.y, 3)
  }
  drawSprite(playerPic, player.x, player.y, 3)
  text("Score " + score + "  Best " + bestScore(), 8, 20, "white")
  text("Lives " + lives + "  Coins left " + coinsLeft(), 8, 40, "white")
}

scene title {
  enter {
  }
  every frame {
    clear("#0f172a")
    text("Coin Hop", 100, 150, "white")
    text("Arrow keys move, Space jumps", 40, 190, "white")
    text("Collect all 6 coins", 80, 215, "white")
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
    reset()
  }
  every frame {
    move()
    jump()
    fall()
    collect()
    walk()
    draw()
    if coinsLeft() == 0 {
      switch win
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
    text("You got all the coins", 50, 150, "white")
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
