// Tile Pick: six number tiles in a shuffled row. Left and Right arrow keys move the cursor.
// Space takes the tile under the cursor and adds it to your row. Your row should grow from the
// smallest number to the biggest, so every tile that comes out of order costs one mistake.
// Enter or touch starts a new round when the row is finished.

let tiles = newList()
let wanted = newList()
let row = newList()
let cursor = 0
let mistakes = 0
let finished = false

// Makes six random tiles, and a sorted copy of them that the row is checked against.
fn deal() {
  tiles = newList()
  let n = 0
  while n < 6 {
    push(tiles, randInt(1, 9))
    n = n + 1
  }
  wanted = newList()
  for t in tiles {
    push(wanted, t)
  }
  sort(wanted)
  row = newList()
  cursor = 0
  mistakes = 0
  finished = false
}

// How many tiles are at or below a number. Bigger tiles are skipped with continue.
fn smallCount(limit) {
  let count = 0
  for t in tiles {
    if t > limit {
      continue
    }
    count = count + 1
  }
  return count
}

// Takes the tile under the cursor. The round ends when no tiles are left.
fn pick() {
  if not finished {
    let t = removeAt(tiles, cursor)
    if t != at(wanted, size(row)) {
      mistakes = mistakes + 1
    }
    push(row, t)
    if size(tiles) == 0 {
      finished = true
      saveBest(6 - mistakes)
      sound("win")
    } else if cursor >= size(tiles) {
      cursor = size(tiles) - 1
    }
  }
}

fn draw() {
  clear("#0f172a")
  let x = 20
  let i = 0
  for t in tiles {
    if i == cursor {
      rect(x - 4, 170, 52, 52, "#facc15")
    }
    rect(x, 180, 44, 44, "#38bdf8")
    text("" + t, x + 14, 208, "#0f172a")
    x = x + 52
    i = i + 1
  }
  text("Your row: " + join(row, " "), 12, 60, "white")
  text("Mistakes " + mistakes + "   Done " + round(100 * size(row) / 6) + " percent", 12, 90, "white")
  text("Small tiles left: " + smallCount(4), 12, 120, "white")
  if finished {
    text("Finished with " + (6 - mistakes) + " right. Enter or touch to play again", 10, 280, "white")
  }
}

when start {
  deal()
}

when key "ArrowLeft" {
  if cursor > 0 {
    cursor = cursor - 1
  }
}

when key "ArrowRight" {
  if cursor < size(tiles) - 1 {
    cursor = cursor + 1
  }
}

when key "Space" {
  pick()
}

when key "Enter" {
  if finished {
    deal()
  }
}

when touch {
  if finished {
    deal()
  } else {
    pick()
  }
}

every frame {
  draw()
}
