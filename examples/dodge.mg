// Dodge: meteors fall from the top of the screen. Move the ship with the arrow keys
// or drag your finger. Each meteor that gets past the ship adds a point.
// A meteor that touches the ship ends the game. Press Enter or touch to play again.

let screen = "title"
let shipX = 144
let shipY = 360
let meteorX = newList()
let meteorY = newList()
let lastSpawn = 0
let score = 0
let speed = 3

fn startGame() {
  screen = "play"
  shipX = 144
  meteorX = newList()
  meteorY = newList()
  lastSpawn = frameCount()
  score = 0
  speed = 3
}

fn endGame() {
  screen = "over"
  saveBest(score)
  shake(6)
  sound("over")
}

// A new meteor every 45 frames. The gap gets shorter as the score grows, but never below 20.
fn spawn() {
  let gap = 45 - score * 2
  if gap < 20 {
    gap = 20
  }
  if frameCount() - lastSpawn >= gap {
    lastSpawn = frameCount()
    push(meteorX, randInt(0, 304))
    push(meteorY, -16)
  }
}

// Moves every meteor down. The lists are rebuilt, so only meteors still on screen are kept.
fn fall() {
  speed = min(6, 3 + score / 8)
  let keepX = newList()
  let keepY = newList()
  for i in range(0, size(meteorX)) {
    let x = at(meteorX, i)
    let y = at(meteorY, i) + speed
    if hit(shipX, shipY, 32, 16, x, y, 16, 16) {
      endGame()
    } else if y > 400 {
      score = score + 1
    } else {
      push(keepX, x)
      push(keepY, y)
    }
  }
  meteorX = keepX
  meteorY = keepY
}

fn moveShip() {
  if keyDown("ArrowLeft") {
    shipX = shipX - 5
  }
  if keyDown("ArrowRight") {
    shipX = shipX + 5
  }
  if pointerDown() {
    shipX = pointerX() - 16
  }
  if shipX < 0 {
    shipX = 0
  }
  if shipX > 288 {
    shipX = 288
  }
}

fn begin() {
  if screen != "play" {
    startGame()
  }
}

fn draw() {
  clear("#0f172a")
  if screen == "title" {
    text("Dodge", 112, 150, "white")
    text("Arrow keys or drag to move", 24, 190, "white")
    text("Enter or touch to start", 40, 215, "white")
  } else {
    for i in range(0, size(meteorX)) {
      rect(at(meteorX, i), at(meteorY, i), 16, 16, "#f87171")
    }
    rect(shipX, shipY, 32, 16, "#4ade80")
    text("Score " + score + "  Best " + bestScore(), 8, 20, "white")
    if screen == "over" {
      text("Game over. Tap to play again", 12, 215, "white")
    }
  }
}

when key "Enter" {
  begin()
}

when touch {
  begin()
}

every frame {
  if screen == "play" {
    moveShip()
    spawn()
    fall()
  }
  draw()
}
