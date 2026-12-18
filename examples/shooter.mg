// Space shooter: ships come down from the top of the screen, and your ship at the bottom
// shoots them. Move with the arrow keys or drag. Hold Space, or keep your finger down, to fire.
// Each ship you destroy is 10 points. You have 3 lives. A ship that reaches the bottom, or that
// hits your ship, takes one life. The best score is kept on this device.
// Press Enter or touch to start, and again after game over.

let shipPic = sprite("..a..\n.aaa.\naaaaa\na.a.a", { a: "#4ade80" })
let enemyPic = sprite("bbbbb\nb.b.b\nbbbbb\n.b.b.", { b: "#f87171" })
let bulletPic = sprite("y\ny\ny", { y: "#fde047" })

let player = { x: 144, y: 360 }
let enemies = newList()
let bullets = newList()
let score = 0
let lives = 3

// Starts a fresh game: no ships, no bullets, three lives.
fn reset() {
  player.x = 144
  enemies = newList()
  bullets = newList()
  score = 0
  lives = 3
  timerSet("spawn", 30)
  timerSet("reload", 0)
}

// The ship moves with the arrow keys, or follows the finger. It stays on the screen.
fn moveShip() {
  if keyDown("ArrowLeft") {
    player.x = player.x - 5
  }
  if keyDown("ArrowRight") {
    player.x = player.x + 5
  }
  if pointerDown() {
    player.x = pointerX() - 10
  }
  player.x = clamp(player.x, 0, 300)
}

// Space or a held finger fires one bullet, at most one every 12 frames.
fn fire() {
  if (keyDown("Space") or pointerDown()) and timerDone("reload") {
    push(bullets, { x: player.x + 9, y: player.y - 6, alive: true })
    timerSet("reload", 12)
    sound("shoot")
  }
}

// A new ship comes in from the top when the spawn timer is done. More score means faster spawns.
fn spawn() {
  if timerDone("spawn") {
    push(enemies, { x: randInt(0, 304), y: -12, alive: true })
    timerSet("spawn", max(15, 40 - score))
  }
}

// Bullets go up. A bullet that leaves the top of the screen is gone.
fn moveBullets() {
  for b in bullets {
    b.y = b.y - 8
    if b.y < -10 {
      b.alive = false
    }
  }
}

// Ships go down, and get a little faster as the score grows.
// A ship that reaches the bottom costs one life.
fn moveEnemies() {
  let speed = 1 + score / 40
  for e in enemies {
    e.y = e.y + speed
    if e.y > 400 {
      e.alive = false
      lives = lives - 1
      sound("hit")
    }
  }
}

// A bullet that touches a ship destroys both, and gives 10 points.
// A ship that touches our ship costs one life.
fn collide() {
  for e in enemies {
    for b in bullets {
      if e.alive and b.alive and hit(b.x, b.y, 2, 6, e.x, e.y, 15, 12) {
        e.alive = false
        b.alive = false
        score = score + 10
        sound("explode")
      }
    }
    if e.alive and hit(player.x, player.y, 20, 16, e.x, e.y, 15, 12) {
      e.alive = false
      lives = lives - 1
      sound("hit")
    }
  }
}

// Removes the ships and bullets that are gone, so the lists stay short.
fn tidy() {
  let keepE = newList()
  for e in enemies {
    if e.alive {
      push(keepE, e)
    }
  }
  enemies = keepE
  let keepB = newList()
  for b in bullets {
    if b.alive {
      push(keepB, b)
    }
  }
  bullets = keepB
}

fn draw() {
  clear("#0f172a")
  for e in enemies {
    drawSprite(enemyPic, e.x, e.y, 3)
  }
  for b in bullets {
    drawSprite(bulletPic, b.x, b.y, 2)
  }
  drawSprite(shipPic, player.x, player.y, 4)
  text("Score " + score + "  Best " + bestScore(), 8, 20, "white")
  text("Lives " + lives, 8, 40, "white")
}

scene title {
  enter {
  }
  every frame {
    clear("#0f172a")
    text("Space Shooter", 90, 150, "white")
    text("Arrow keys or drag to move", 30, 190, "white")
    text("Space or hold a finger to fire", 24, 215, "white")
    text("Enter or touch to start", 45, 240, "white")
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
    moveShip()
    fire()
    spawn()
    moveBullets()
    moveEnemies()
    collide()
    tidy()
    draw()
    if lives <= 0 {
      switch over
    }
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
