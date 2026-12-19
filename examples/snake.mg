// Snake on a 20 x 25 grid. Arrow keys steer. Eat the red food to grow.
// Hitting a wall or yourself ends the game. Tap to start, and tap again to play after game over.

let cell = 16
let cols = 20
let rows = 25
let xs = newList()
let ys = newList()
let dx = 1
let dy = 0
let grow = 0
let timer = 0
let turned = false
let hasNext = false
let nextX = 0
let nextY = 0
let score = 0
let over = false
let foodX = 0
let foodY = 0
let started = false

fn placeFood() {
  let free = false
  while not free {
    foodX = randInt(0, cols - 1)
    foodY = randInt(0, rows - 1)
    free = true
    let i = 0
    while i < size(xs) {
      if at(xs, i) == foodX and at(ys, i) == foodY {
        free = false
      }
      i = i + 1
    }
  }
}

fn reset() {
  xs = newList()
  ys = newList()
  push(xs, 5)
  push(ys, 12)
  push(xs, 4)
  push(ys, 12)
  push(xs, 3)
  push(ys, 12)
  dx = 1
  dy = 0
  grow = 0
  timer = 0
  turned = false
  hasNext = false
  score = 0
  over = false
  placeFood()
}

fn endGame() {
  over = true
  saveBest(score)
  shake(6)
  sound("over")
}

// Enter or a tap starts the game, and starts a new one after game over.
fn begin() {
  if over {
    reset()
  }
  started = true
}

// An arrow key steers from the title screen too, and does nothing after game over.
fn steer(nx, ny) {
  if not over {
    started = true
    turn(nx, ny)
  }
}

// One turn is used per move. A second quick key press before the next move is kept and used
// on the move after, so fast turns like Up then Left are not lost. A snake cannot turn straight
// back on itself, and pressing the same direction again does nothing.
fn turn(nx, ny) {
  let reverse = nx == 0 - dx and ny == 0 - dy
  let same = nx == dx and ny == dy
  if reverse or same {
    return 0
  }
  if not turned {
    dx = nx
    dy = ny
    turned = true
  } else {
    nextX = nx
    nextY = ny
    hasNext = true
  }
}

fn step() {
  let hx = at(xs, 0) + dx
  let hy = at(ys, 0) + dy
  if hx < 0 or hy < 0 or hx >= cols or hy >= rows {
    endGame()
    return 0
  }
  let i = 0
  while i < size(xs) {
    if at(xs, i) == hx and at(ys, i) == hy {
      endGame()
      return 0
    }
    i = i + 1
  }
  let eat = hx == foodX and hy == foodY
  if eat {
    score = score + 1
    grow = grow + 3
    beep(660, 60)
  }
  // Add one cell at the end, shift every cell one place back, then put the head in front.
  push(xs, 0)
  push(ys, 0)
  let k = size(xs) - 1
  while k > 0 {
    setAt(xs, k, at(xs, k - 1))
    setAt(ys, k, at(ys, k - 1))
    k = k - 1
  }
  setAt(xs, 0, hx)
  setAt(ys, 0, hy)
  if grow > 0 {
    grow = grow - 1
  } else {
    removeLast(xs)
    removeLast(ys)
  }
  if eat {
    placeFood()
  }
  turned = false
  if hasNext {
    dx = nextX
    dy = nextY
    hasNext = false
    turned = true
  }
}

fn draw() {
  clear("#0f172a")
  let i = 0
  while i < size(xs) {
    let color = "#4ade80"
    if i == 0 {
      color = "#bef264"
    }
    rect(at(xs, i) * cell + 1, at(ys, i) * cell + 1, cell - 2, cell - 2, color)
    i = i + 1
  }
  rect(foodX * cell + 3, foodY * cell + 3, cell - 6, cell - 6, "#f87171")
  text("Score " + score + "  Best " + bestScore(), 8, 20, "white")
  if not started {
    text("Snake", 100, 110, "white")
    text("Arrow keys or drag to steer", 14, 135, "white")
    text("Eat the red food to grow", 22, 160, "white")
    text("Tap to start", 90, 240, "white")
  }
  if over {
    text("Game over. Tap to play again", 12, 200, "white")
    text("Score " + score, 12, 224, "white")
  }
}

when start {
  reset()
}

when key "ArrowLeft" {
  steer(-1, 0)
}

when key "ArrowRight" {
  steer(1, 0)
}

when key "ArrowUp" {
  steer(0, -1)
}

when key "ArrowDown" {
  steer(0, 1)
}

when key "Enter" {
  begin()
}

// Touch: start the game, or restart after game over. Otherwise steer toward the finger.
when touch {
  if over or not started {
    begin()
  } else {
    let ax = pointerX() - (at(xs, 0) * cell + cell / 2)
    let ay = pointerY() - (at(ys, 0) * cell + cell / 2)
    if ax > 0 and ax * ax > ay * ay {
      turn(1, 0)
    } else if ax < 0 and ax * ax > ay * ay {
      turn(-1, 0)
    } else if ay > 0 {
      turn(0, 1)
    } else {
      turn(0, -1)
    }
  }
}

every frame {
  timer = timer + 1
  if started and not over and timer >= 6 {
    timer = 0
    step()
  }
  draw()
}
