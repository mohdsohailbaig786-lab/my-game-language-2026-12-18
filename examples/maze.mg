// Maze runner: guide the runner through three mazes. In each maze, collect every yellow gem,
// then reach the green exit. Move one step at a time with the arrow keys, or with the touch buttons.
// Walls stop you. Ghosts walk up and down the corridors. If a ghost touches you, you lose a life
// and go back to the start of the maze. You have 3 lives. Each gem is 10 points, and each maze
// you finish is 50 points. The best score is kept on this device.
// Press Enter or touch to start, and again after the game ends.

let mazeColors = { w: "#334155", e: "#4ade80", g: "#0f172a", s: "#1e293b" }

let map1 = sprite("wwwwwwwwww\nwsg.....gw\nw.wwwww.ww\nw.w...w..w\nw.w.w.w.ww\nw...w.wg.w\nww.ww.ww.w\nwg.....w.w\nw.wwww.w.w\nw.g....w.e\nwwwwwwwwww", mazeColors)
let map2 = sprite("wwwwwwwwww\nwsg...w..w\nw.ww.ww.gw\nw....w...w\nwwww.w.w.w\nwg...w.g.w\nw.w.w...ww\nw.w.wwwg.w\nw.w......w\nw.wwwwww..\nwwwwwwwwwe", mazeColors)
let map3 = sprite("wwwwwwwwww\nwsg.g.g..w\nw.wwww.w.w\nw.w..w...w\nwgw.ww.gww\nw..g.w..ww\nww.w.w...w\nw.wg.w.w.w\nw..w...wg.\nww.w.wgw..\nwwwwwwwwwe", mazeColors)

let runnerPic = sprite("bbb\nbbb\n.b.", { b: "#60a5fa" })
let ghostPic = sprite("ooo\nooo\no.o", { o: "#f87171" })

let curMap = map1
let level = 1
let score = 0
let lives = 3
let finished = false
let player = { c: 1, r: 1 }
let startC = 1
let startR = 1
let gems = newList()
let ghosts = newList()

// Adds one ghost. It starts at column c, row r, and moves dc columns and dr rows each step.
fn addGhost(c, r, dc, dr) {
  push(ghosts, { c: c, r: r, dc: dc, dr: dr })
}

// Sets up maze number n: its picture, its gems, its ghosts, and the runner at the start.
// The start is the light square in the picture, and a gem is a square painted like the background.
fn loadLevel(n) {
  level = n
  if n == 1 {
    curMap = map1
  }
  if n == 2 {
    curMap = map2
  }
  if n == 3 {
    curMap = map3
  }
  gems = newList()
  ghosts = newList()
  for r in range(0, spriteHeight(curMap)) {
    for c in range(0, spriteWidth(curMap)) {
      if tileAt(curMap, c, r) == "#0f172a" {
        push(gems, { c: c, r: r, got: false })
      }
      if tileAt(curMap, c, r) == "#1e293b" {
        startC = c
        startR = r
      }
    }
  }
  player = { c: startC, r: startR }
  if n == 1 {
    addGhost(3, 3, 1, 0)
    addGhost(4, 7, -1, 0)
  }
  if n == 2 {
    addGhost(2, 3, 1, 0)
    addGhost(6, 8, -1, 0)
    addGhost(5, 6, 1, 0)
  }
  if n == 3 {
    addGhost(3, 3, 1, 0)
    addGhost(4, 8, 1, 0)
    addGhost(5, 1, 1, 0)
  }
  timerSet("ghost", 12)
  timerSet("safe", 60)
}

// How many gems are still on the floor in this maze.
fn gemsLeft() {
  let n = 0
  for gem in gems {
    if not gem.got {
      n = n + 1
    }
  }
  return n
}

// One step in direction (dc, dr). A wall blocks the step. Stepping on a gem collects it.
// Reaching the exit after all gems are collected finishes the maze.
fn stepTo(dc, dr) {
  let nc = player.c + dc
  let nr = player.r + dr
  if not (tileAt(curMap, nc, nr) == "#334155") {
    player.c = nc
    player.r = nr
    for gem in gems {
      if not gem.got and gem.c == nc and gem.r == nr {
        gem.got = true
        score = score + 10
        sound("coin")
      }
    }
    if gemsLeft() == 0 and tileAt(curMap, nc, nr) == "#4ade80" {
      finishLevel()
    }
  }
}

// The maze is done: 50 points, then the next maze, or the end of the game after maze 3.
fn finishLevel() {
  score = score + 50
  sound("win")
  if level == 3 {
    finished = true
  } else {
    loadLevel(level + 1)
  }
}

// Each ghost takes one step along its corridor. A wall turns it around.
fn moveGhosts() {
  for ghost in ghosts {
    let nc = ghost.c + ghost.dc
    let nr = ghost.r + ghost.dr
    if tileAt(curMap, nc, nr) == "#334155" {
      ghost.dc = 0 - ghost.dc
      ghost.dr = 0 - ghost.dr
    } else {
      ghost.c = nc
      ghost.r = nr
    }
  }
}

// A ghost on the runner's square costs one life, and the runner goes back to the start.
// After a hit the runner is safe for 60 frames, so one ghost cannot take many lives at once.
fn checkHits() {
  for ghost in ghosts {
    if timerDone("safe") and ghost.c == player.c and ghost.r == player.r {
      lives = lives - 1
      player = { c: startC, r: startR }
      timerSet("safe", 60)
      sound("hit")
    }
  }
}

fn draw() {
  clear("#0f172a")
  drawSprite(curMap, 0, 40, 32)
  for gem in gems {
    if not gem.got {
      circle(gem.c * 32 + 16, 40 + gem.r * 32 + 16, 6, "#fde047")
    }
  }
  for ghost in ghosts {
    drawSprite(ghostPic, ghost.c * 32 + 4, 40 + ghost.r * 32 + 4, 8)
  }
  drawSprite(runnerPic, player.c * 32 + 4, 40 + player.r * 32 + 4, 8)
  text("Level " + level + "  Score " + score + "  Lives " + lives + "  Gems " + gemsLeft(), 8, 26, "white")
}

scene title {
  enter {
  }
  every frame {
    clear("#0f172a")
    text("Maze Runner", 100, 130, "white")
    text("Arrow keys or touch to move", 40, 170, "white")
    text("Collect every gem, then exit", 40, 195, "white")
    text("Ghosts take one life each", 50, 220, "white")
    text("Enter or touch to start", 50, 260, "white")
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
    score = 0
    lives = 3
    finished = false
    loadLevel(1)
  }
  when key "ArrowLeft" {
    stepTo(-1, 0)
  }
  when key "ArrowRight" {
    stepTo(1, 0)
  }
  when key "ArrowUp" {
    stepTo(0, -1)
  }
  when key "ArrowDown" {
    stepTo(0, 1)
  }
  every frame {
    if timerDone("ghost") {
      moveGhosts()
      timerSet("ghost", 12)
    }
    checkHits()
    draw()
    if lives <= 0 {
      switch over
    }
    if finished {
      switch won
    }
  }
}

scene won {
  enter {
    saveBest(score)
    sound("win")
  }
  every frame {
    clear("#0f172a")
    text("All 3 mazes clear", 80, 150, "white")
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
