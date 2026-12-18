// Brick Breaker: a ball bounces off the walls, the paddle and the bricks. Break every brick to clear a level.
// Left and Right arrow keys move the paddle, and so does dragging on the screen (or touching and holding).
// Space or a tap launches the ball. Where the ball hits the paddle decides the way it bounces.
// The ball falling below the paddle costs one life. Lose all 3 lives and the game is over.
// Level 1 has 4 rows of bricks, level 2 has 5 and level 3 has 6. The ball is faster on each level.
// Press Enter or touch to start, and again after the game ends.

let level = 1
let lives = 3
let score = 0
let speed = 2.8
let bricks = newList()
let paddle = { x: 130, y: 372, w: 60, h: 8 }
let ball = { x: 160, y: 367, vx: 0, vy: 0, px: 160, py: 367, moving: false }

// Colour of a brick row. Row 0 is the top row.
fn colorOf(r) {
  if r == 0 {
    return "#f87171"
  }
  if r == 1 {
    return "#fb923c"
  }
  if r == 2 {
    return "#facc15"
  }
  if r == 3 {
    return "#4ade80"
  }
  if r == 4 {
    return "#38bdf8"
  }
  return "#a78bfa"
}

// Adds one brick. Its top left corner is at x, y. Each brick is 36 wide and 12 high.
fn addBrick(x, y, color) {
  push(bricks, { x: x, y: y, w: 36, h: 12, alive: true, color: color })
}

// Sets the ball so it sits on the paddle, ready to launch.
fn ride() {
  ball.moving = false
  ball.vx = 0
  ball.vy = 0
  ball.x = paddle.x + paddle.w / 2
  ball.y = paddle.y - 5
  ball.px = ball.x
  ball.py = ball.y
}

// Puts level n in place: 3 + n rows of 8 bricks, and a ball speed that grows each level.
fn loadLevel(n) {
  bricks = newList()
  speed = 2.4 + 0.4 * n
  for r in range(0, 3 + n) {
    for c in range(0, 8) {
      addBrick(10 + c * 38, 60 + r * 16, colorOf(r))
    }
  }
  ride()
}

// A new run: level 1, 3 lives, no score.
fn newGame() {
  level = 1
  score = 0
  lives = 3
  paddle.x = 130
  loadLevel(1)
  timerSet("banner", 90)
}

// Sets the ball's speed in a direction. offset runs from -1 (far left) to 1 (far right), 0 is straight up.
// A ball that hits the edge of the paddle goes off at a wider angle than one that hits the middle.
fn setAngle(offset) {
  let vx = offset * 0.8 * speed
  ball.vx = vx
  ball.vy = 0 - sqrt(speed * speed - vx * vx)
}

// The paddle follows the pointer while it is pressed. Otherwise Left and Right move it.
fn movePaddle() {
  if pointerDown() {
    paddle.x = pointerX() - paddle.w / 2
  } else {
    if keyDown("ArrowLeft") {
      paddle.x = paddle.x - 5
    }
    if keyDown("ArrowRight") {
      paddle.x = paddle.x + 5
    }
  }
  paddle.x = clamp(paddle.x, 0, 320 - paddle.w)
}

// Space or a tap sends the ball up from the paddle, if it is still resting there.
fn launch() {
  if ball.moving == false {
    ball.moving = true
    setAngle(0.3)
    sound("jump")
  }
}

// One step of the ball: move, bounce off the walls, the paddle and one brick, and lose a life below the paddle.
fn stepBall() {
  ball.px = ball.x
  ball.py = ball.y
  ball.x = ball.x + ball.vx
  ball.y = ball.y + ball.vy
  if ball.x < 3 {
    ball.x = 3
    ball.vx = abs(ball.vx)
  }
  if ball.x > 317 {
    ball.x = 317
    ball.vx = 0 - abs(ball.vx)
  }
  if ball.y < 3 {
    ball.y = 3
    ball.vy = abs(ball.vy)
  }
  // Only a ball that is coming down can bounce off the paddle.
  if ball.vy > 0 and hit(ball.x - 3, ball.y - 3, 6, 6, paddle.x, paddle.y, paddle.w, paddle.h) {
    ball.y = paddle.y - 3
    let offset = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1)
    setAngle(offset)
    sound("click")
  }
  // Only the first brick that the ball touches in this step breaks.
  for b in bricks {
    if b.alive and hit(ball.x - 3, ball.y - 3, 6, 6, b.x, b.y, b.w, b.h) {
      b.alive = false
      score = score + 10
      sound("coin")
      burst(b.x + 18, b.y + 6, b.color, 10, 20)
      // It came from above or below, so it bounces up or down. Otherwise it came from a side.
      if ball.py + 3 <= b.y or ball.py - 3 >= b.y + b.h {
        ball.vy = 0 - ball.vy
      } else {
        ball.vx = 0 - ball.vx
      }
      break
    }
  }
  if ball.y > 400 {
    lives = lives - 1
    sound("hit")
    shake(4)
    ride()
  }
}

// How many bricks are still standing.
fn bricksLeft() {
  let n = 0
  for b in bricks {
    if b.alive {
      n = n + 1
    }
  }
  return n
}

fn draw() {
  clear("#0f172a")
  for b in bricks {
    if b.alive {
      rect(b.x, b.y, b.w, b.h, b.color)
    }
  }
  rect(paddle.x, paddle.y, paddle.w, paddle.h, "#e2e8f0")
  circle(ball.x, ball.y, 3, "#fde047")
  text("Level " + level + " / 3   Lives " + lives, 8, 20, "white")
  text("Score " + score + "   Best " + bestScore(), 8, 40, "white")
  text("Bricks left " + bricksLeft(), 8, 390, "#94a3b8")
  if timerLeft("banner") > 0 {
    text("Level " + level, 120, 200, "white")
  }
}

scene title {
  enter {
  }
  every frame {
    clear("#0f172a")
    text("Brick Breaker", 80, 150, "white")
    text("Left/Right or drag: paddle", 30, 190, "white")
    text("Space or tap: launch ball", 30, 212, "white")
    text("Break all bricks in 3 levels", 25, 234, "white")
    text("Enter or touch to start", 45, 268, "white")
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
    movePaddle()
    if ball.moving {
      stepBall()
    } else {
      ride()
    }
    draw()
    if lives <= 0 {
      switch over
    } else if bricksLeft() == 0 {
      if level == 3 {
        switch win
      } else {
        level = level + 1
        loadLevel(level)
        timerSet("banner", 90)
      }
    }
  }
  when key "Space" {
    launch()
  }
  when touch {
    launch()
  }
}

scene win {
  enter {
    saveBest(score)
    sound("win")
  }
  every frame {
    clear("#0f172a")
    text("All 3 levels cleared", 70, 150, "white")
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
