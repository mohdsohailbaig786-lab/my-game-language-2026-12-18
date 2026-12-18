// Catch: move the basket with the arrow keys or your finger.
// Catch the yellow dots. Miss three and the game ends. Enter or touch starts again.

let basketX = 140
let basketY = 360
let basketW = 40
let basketH = 14
let dotX = 0
let dotY = 0
let dotSpeed = 2
let caught = 0
let missed = 0
let over = false

fn respawn() {
  dotX = randInt(0, 310)
  dotY = 0
}

fn restart() {
  basketX = 140
  caught = 0
  missed = 0
  dotSpeed = 2
  over = false
  respawn()
}

fn draw() {
  clear("#0f172a")
  rect(basketX, basketY, basketW, basketH, "#38bdf8")
  circle(dotX + 5, dotY + 5, 5, "#facc15")
  text("Caught " + caught + "   Missed " + missed, 8, 20, "white")
  if over {
    text("Game over. Press Enter or touch to play again", 10, 200, "white")
  }
}

when start {
  respawn()
}

when key "Enter" {
  if over {
    restart()
  }
}

when touch {
  if over {
    restart()
  }
}

every frame {
  if not over {
    if keyDown("ArrowLeft") {
      basketX = basketX - 5
    }
    if keyDown("ArrowRight") {
      basketX = basketX + 5
    }
    if pointerDown() {
      basketX = pointerX() - basketW / 2
    }
    if basketX < 0 {
      basketX = 0
    }
    if basketX > 320 - basketW {
      basketX = 320 - basketW
    }
    dotY = dotY + dotSpeed
    if hit(basketX, basketY, basketW, basketH, dotX, dotY, 10, 10) {
      caught = caught + 1
      dotSpeed = dotSpeed + 0.1
      beep(520, 50)
      respawn()
    } else if dotY > 400 {
      missed = missed + 1
      respawn()
      if missed >= 3 {
        over = true
        saveBest(caught)
        shake(6)
      }
    }
  }
  draw()
}
