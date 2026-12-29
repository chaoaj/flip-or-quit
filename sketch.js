// sketch.js
// Draws the table with p5.js and connects the buttons to the rules in game.js.

// Same colors as style.css
const COLORS = {
  emptySpot: "#08351f", // where a card used to be
  panel: "#fff1c2",
  accent: "#ffce3a",
  ink: "#1a1b41",
  red: "#b3121d",
  card: "#ffffff",
  players: ["#1f3fa8", "#9b1455"], // you, computer
};
const FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';

const COMPUTER_PAUSE = 1500; // milliseconds between the computer's moves
const FLIP_TIME = 300;
const GAP = 8;
const METER_HEIGHT = 34;
const MIN_CARD_HEIGHT = 44; // keeps cards big enough to tap

let game = null;
let computer = null;
let level = "easy";
let firstPlayer = COMPUTER; // swaps before every game, so you start the first one

let columns = 6;
let cardW = 60;
let cardH = 80;
let boardLeft = 0;
let views = []; // how far each card is through its flip and its removal, 0 to 1
let cardButtons = [];
let focusCard = 0; // the card the arrow keys are on
let bustTime = 0;

// The next thing that happens by itself (a computer move, or keeping a 20).
// There is only ever one, and it waits while the rules or title page is open.
let nextStep = null;
let nextStepTimer = null;

const byId = (id) => document.getElementById(id);

// -------------------------------------------------------------------- p5.js

function setup() {
  createCanvas(100, 100).parent("board");
  noLoop();

  textFont(FONT);
  textStyle(BOLD);

  makeCardButtons();
  connectControls();
}

function windowResized() {
  if (game && !byId("game").hidden) layoutBoard();
}

function draw() {
  if (!game) return;
  clear();

  if (game.phase === "over") {
    drawFinalPiles();
    noLoop();
    return;
  }

  let moving = false;
  drawMeter();
  game.cards.forEach((card, i) => {
    const view = views[i];
    const turnGoal = card.state === "down" ? 0 : 1;
    const goneGoal = card.state === "taken" ? 1 : 0;
    view.turn = stepToward(view.turn, turnGoal);
    view.gone = stepToward(view.gone, goneGoal);
    if (view.turn !== turnGoal || view.gone !== goneGoal) moving = true;
    drawTableCard(card, view, i);
  });

  // Only animate while something is moving. This saves phone batteries.
  if (!moving) noLoop();
}

function stepToward(value, goal) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return goal;
  const amount = min(deltaTime, 50) / FLIP_TIME;
  return value < goal ? min(value + amount, goal) : max(value - amount, goal);
}

// ------------------------------------------------------------------ drawing

function cardPosition(i) {
  return {
    x: boardLeft + (i % columns) * (cardW + GAP),
    y: METER_HEIGHT + GAP + floor(i / columns) * (cardH + GAP),
  };
}

// The bar across the top. Each flipped card fills its value, up to the 20 line.
// A bust fills the striped zone past the line.
function drawMeter() {
  const x = 2;
  const y = 2;
  const w = width - 4;
  const h = METER_HEIGHT - 4;
  const unit = w / 26; // 20 points, then a striped bust zone
  const limitX = x + unit * LIMIT;
  const end = x + w;

  // Background, with stripes in the bust zone
  noStroke();
  fill(COLORS.card);
  rect(x, y, limitX - x, h);
  fill(COLORS.panel);
  rect(limitX, y, end - limitX, h);
  stroke(COLORS.ink);
  strokeWeight(2);
  for (let sx = limitX + 8; sx < end + h; sx += 9) {
    const bottomX = sx - h;
    line(min(sx, end), sx > end ? y + (sx - end) : y, max(bottomX, limitX), bottomX < limitX ? y + h - (limitX - bottomX) : y + h);
  }

  // One tick for each point
  strokeWeight(1);
  for (let n = 1; n < LIMIT; n++) {
    const tick = n % 5 === 0 ? h * 0.5 : h * 0.2;
    line(x + n * unit, y + h - tick, x + n * unit, y + h);
  }

  // The cards flipped this turn
  textAlign(CENTER, CENTER);
  textSize(min(16, unit * 1.5));
  let left = x;
  for (const i of game.flipped) {
    const value = game.cards[i].value;
    const right = min(left + value * unit, limitX);
    stroke(COLORS.card);
    strokeWeight(2);
    fill(COLORS.players[game.turn]);
    rect(left, y, right - left, h);
    noStroke();
    fill(COLORS.card);
    if (right - left > 5) text(value, (left + right) / 2, y + h / 2 + 1);
    left = right;
  }

  // Outline and the 20 line
  noFill();
  stroke(COLORS.card);
  strokeWeight(2);
  rect(x, y, w, h, 4);
  stroke(COLORS.ink);
  strokeWeight(4);
  line(limitX, y, limitX, y + h);

  if (game.phase === "bust") {
    noStroke();
    fill(COLORS.ink);
    rect(limitX, y, end - limitX, h);
    fill(COLORS.accent);
    text("BUST", (limitX + end) / 2, y + h / 2 + 1);
  } else if (left < limitX) {
    noStroke();
    fill(COLORS.ink);
    rect(limitX - unit * 2.4, y, unit * 2.4, h);
    fill(COLORS.card);
    text(LIMIT, limitX - unit * 1.2, y + h / 2 + 1);
  }
}

function drawTableCard(card, view, i) {
  const { x, y } = cardPosition(i);

  if (view.gone > 0) {
    // An empty spot where a card used to be
    noStroke();
    fill(COLORS.emptySpot);
    rect(x, y, cardW, cardH, 8);
  }
  if (view.gone === 1) return;

  push();
  translate(x + cardW / 2, y + cardH / 2);
  scale(1 - view.gone);
  scale(max(abs(cos(PI * view.turn)), 0.02), 1); // squeeze sideways to flip
  if (view.turn > 0.5) {
    drawFace(card, cardW, cardH, COLORS.players[game.turn]);
  } else {
    drawBack(cardW, cardH);
  }
  pop();
}

// Both card drawings are centered on (0, 0).
function drawBack(w, h) {
  stroke(COLORS.card); // the white edge makes blue stand out on green
  strokeWeight(3);
  fill(COLORS.players[YOU]);
  rect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 8);
  noFill();
  stroke(COLORS.accent);
  strokeWeight(1.5);
  rect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 4);
  noStroke();
  fill(COLORS.accent);
  textAlign(CENTER, CENTER);
  textSize(min(w, h) * 0.45);
  text("?", 0, h * 0.02);
}

function drawFace(card, w, h, edge) {
  stroke(edge);
  strokeWeight(4);
  fill(COLORS.card);
  rect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 8);

  const suitColor = card.suit === "hearts" || card.suit === "diamonds" ? COLORS.red : COLORS.ink;
  const big = min(w * 0.42, h * 0.4);
  noStroke();
  fill(suitColor);

  // Letters also show what they are worth, such as K=13
  textAlign(LEFT, CENTER);
  textSize(big);
  const isLetter = "AJQK".includes(card.rank);
  const worth = isLetter ? "=" + card.value : "";
  const rankW = textWidth(card.rank);
  textSize(big * 0.55);
  const worthW = worth ? textWidth(worth) : 0;
  const startX = -(rankW + worthW) / 2;
  const rankY = -h * 0.18;
  if (worth) text(worth, startX + rankW, rankY + big * 0.12);
  textSize(big);
  text(card.rank, startX, rankY);

  drawSuit(card.suit, 0, h * 0.24, min(w * 0.36, h * 0.36));
}

// Suits are drawn as shapes, so they look the same on every device.
function drawSuit(suit, x, y, size) {
  push();
  translate(x, y);
  scale(size / 100); // each suit is drawn about 100 units tall
  if (suit === "diamonds") {
    quad(0, -52, 38, 0, 0, 52, -38, 0);
  } else if (suit === "hearts") {
    heart();
  } else if (suit === "spades") {
    push();
    translate(0, -8);
    scale(1, -0.9);
    heart();
    pop();
    triangle(0, 5, -20, 50, 20, 50);
  } else {
    circle(0, -26, 46);
    circle(-25, 10, 46);
    circle(25, 10, 46);
    circle(0, 0, 24);
    triangle(0, 0, -20, 50, 20, 50);
  }
  pop();
}

function heart() {
  beginShape();
  bezierVertex(0, -25);
  bezierVertex(-12, -58);
  bezierVertex(-50, -50);
  bezierVertex(-50, -16);
  bezierVertex(-50, 12);
  bezierVertex(-18, 26);
  bezierVertex(0, 50);
  bezierVertex(18, 26);
  bezierVertex(50, 12);
  bezierVertex(50, -16);
  bezierVertex(50, -50);
  bezierVertex(12, -58);
  bezierVertex(0, -25);
  endShape();
}

// When the table is empty, show the cards each player collected.
function drawFinalPiles() {
  const perRow = 7;
  const halfH = height / 2;
  ["You", "Computer"].forEach((name, player) => {
    const pile = game.piles[player];
    const top = player * halfH;
    noStroke();
    fill(COLORS.card);
    textAlign(LEFT, TOP);
    textSize(22);
    text(`${name}: ${countCards(pile.length)}`, 2, top + 4);

    const rows = max(ceil(pile.length / perRow), 1);
    const w = min((width - GAP * (perRow - 1)) / perRow, ((halfH - 40) / rows - GAP) / 1.3);
    const h = w * 1.3;
    pile.forEach((card, i) => {
      push();
      translate(w / 2 + (i % perRow) * (w + GAP), top + 36 + h / 2 + floor(i / perRow) * (h + GAP));
      drawFace(card, w, h, COLORS.players[player]);
      pop();
    });
  });
}

// ------------------------------------------------------------------- layout

function isWide() {
  return matchMedia("(orientation: landscape) and (min-width: 640px)").matches;
}

// Make the cards as big as will fit. The number of columns is chosen when the
// cards are dealt and does not change if the screen is turned, because moving
// the cards around would spoil everyone's memory of them.
function layoutBoard() {
  const rows = CARDS_ON_TABLE / columns;
  const boardW = byId("board").clientWidth;

  let boardH = window.innerHeight - 24;
  if (!isWide()) {
    const others = [document.querySelector("#game header"), byId("scores"), byId("status"), byId("action")];
    for (const el of others) boardH -= el.offsetHeight + 10;
  }

  const maxW = (boardW - GAP * (columns - 1)) / columns;
  const maxH = (boardH - METER_HEIGHT - GAP * rows) / rows;
  cardH = max(MIN_CARD_HEIGHT, min(maxH, maxW * 1.4));
  cardW = min(maxW, cardH * 1.05);
  boardLeft = (boardW - (cardW * columns + GAP * (columns - 1))) / 2;

  resizeCanvas(boardW, METER_HEIGHT + rows * (cardH + GAP));

  cardButtons.forEach((button, i) => {
    const { x, y } = cardPosition(i);
    button.style.left = x + "px";
    button.style.top = y + "px";
    button.style.width = cardW + "px";
    button.style.height = cardH + "px";
  });
  redrawBoard();
}

function redrawBoard() {
  loop(); // draw() stops itself once nothing is moving
}

// ---------------------------------------------------------------- play a game

function startGame() {
  firstPlayer = 1 - firstPlayer;
  game = new FlipOrQuitGame(firstPlayer);
  computer = new ComputerPlayer(LEVELS[level].recall);
  views = game.cards.map(() => ({ turn: 0, gone: 0 }));
  columns = window.innerWidth > window.innerHeight ? 6 : 4;
  focusCard = 0;

  byId("level-name").textContent = LEVELS[level].name;
  const rows = CARDS_ON_TABLE / columns;
  byId("card-buttons").setAttribute("aria-label", `Cards, ${rows} rows of ${columns}`);
  byId("card-buttons").hidden = false;
  describe(`${CARDS_ON_TABLE} playing cards in ${rows} rows of ${columns}. Each card is also a button.`);

  if (firstPlayer === YOU) {
    say("You go first. Flip a card.");
  } else {
    say("The computer goes first this time.");
    later(computerMove, COMPUTER_PAUSE);
  }
  showScreen("game");
  updateControls();
  layoutBoard();
  focusBoard();
}

function flipCard(index) {
  const player = game.turn;
  const card = game.flip(index);
  if (!card) return;
  computer.watchFlip(index, card.value); // it watches your flips as well as its own

  const who = player === YOU ? "You flip" : "Computer flips";
  const place = player === YOU ? "" : ` at ${placeName(index)}`;
  const flip = `${who} the ${cardName(card)}${place}.`;

  if (game.phase === "bust") {
    bustTime = millis();
    say(`${flip} Bust at ${game.total}! Remember these cards before they go back.`);
  } else if (game.mustQuit) {
    say(`${flip} ${game.total === LIMIT ? "Exactly 20!" : "That's the last card!"}`);
    later(quitTurn, COMPUTER_PAUSE);
  } else {
    say(`${flip} Total ${game.total}, ${LIMIT - game.total} to spare.`);
    if (player === COMPUTER) later(computerMove, COMPUTER_PAUSE);
  }
  updateControls();
  redrawBoard();

  // Move to the button that ends a bust, for keyboard and screen reader users.
  if (game.phase === "bust" && byId("card-buttons").contains(document.activeElement)) {
    byId("action").focus({ preventScroll: true });
  }
}

function computerMove() {
  const move = computer.chooseMove(game);
  if (move === "quit") quitTurn();
  else flipCard(move);
}

function quitTurn() {
  const player = game.turn;
  const verb = game.mustQuit ? "" : `quit at ${game.total} and `; // a 20 is automatic
  const kept = countCards(game.quit());

  if (game.phase === "over") {
    endGame();
  } else if (player === YOU) {
    say(`You ${verb}keep ${kept}. Computer's turn.`);
    later(computerMove, COMPUTER_PAUSE);
  } else {
    say(`Computer ${verb.replace("quit", "quits")}keeps ${kept}. Your turn.`);
  }
  updateControls();
  redrawBoard();
}

function turnCardsBack() {
  const player = game.turn;
  game.turnCardsBack();
  if (player === YOU) {
    say("Cards are face down again. Computer's turn.");
    later(computerMove, COMPUTER_PAUSE);
  } else {
    say("Cards are face down again. Your turn.");
  }
  updateControls();
  redrawBoard();
}

function endGame() {
  const [you, them] = game.piles.map((pile) => pile.length);
  let result = `It's a tie, ${you} cards each!`;
  if (you > them) result = `You win, ${you} cards to ${them}!`;
  if (them > you) result = `Computer wins, ${them} cards to ${you}.`;
  say(`The table is empty. ${result}`);
  describe(`The cards each player collected. You: ${you}. Computer: ${them}.`);

  const hadFocus = byId("card-buttons").contains(document.activeElement);
  byId("card-buttons").hidden = true;
  if (hadFocus) byId("action").focus({ preventScroll: true });
}

// ------------------------------------------------- things that happen later

function later(action, delay) {
  nextStep = { action, delay };
  resumeNextStep();
}

function pauseNextStep() {
  clearTimeout(nextStepTimer);
}

function resumeNextStep() {
  clearTimeout(nextStepTimer);
  if (!nextStep || byId("game").hidden || byId("rules").open) return;
  nextStepTimer = setTimeout(() => {
    const { action } = nextStep;
    nextStep = null;
    action();
  }, nextStep.delay);
}

// ------------------------------------------------------------------- words

function say(message) {
  byId("status").textContent = message;
}

function countCards(n) {
  return n === 1 ? "1 card" : `${n} cards`;
}

function cardName(card) {
  const names = { A: "Ace", J: "Jack", Q: "Queen", K: "King" };
  const worth = names[card.rank] ? ` (${card.value})` : "";
  return `${names[card.rank] || card.rank} of ${card.suit}${worth}`;
}

function placeName(i) {
  return `row ${floor(i / columns) + 1}, column ${(i % columns) + 1}`;
}

// ---------------------------------------------------------------- controls

// True when it is your turn and nothing is about to happen by itself.
function yourMove() {
  return game.turn === YOU && game.phase === "flipping" && !nextStep;
}

function updateControls() {
  byId("you-count").textContent = game.piles[YOU].length;
  byId("computer-count").textContent = game.piles[COMPUTER].length;
  byId("left-count").textContent = game.cardsLeft;
  const playing = game.phase !== "over";
  byId("score-you").classList.toggle("active", playing && game.turn === YOU);
  byId("score-computer").classList.toggle("active", playing && game.turn === COMPUTER);

  game.cards.forEach((card, i) => {
    const what = { down: "face down", up: cardName(card), taken: "empty" }[card.state];
    const button = cardButtons[i];
    button.setAttribute("aria-label", `Row ${floor(i / columns) + 1}, column ${(i % columns) + 1}, ${what}`);
    button.setAttribute("aria-disabled", !(yourMove() && game.canFlip(i)));
    button.tabIndex = i === focusCard ? 0 : -1;
  });

  // One button does whatever makes sense right now.
  let label = "Computer is playing";
  let ready = true;
  if (game.phase === "over") label = "Play again";
  else if (game.phase === "bust") label = "Turn the cards back over";
  else if (yourMove() && game.canQuit()) label = `Quit and keep ${countCards(game.flipped.length)}`;
  else {
    ready = false;
    if (game.turn === YOU) label = game.flipped.length ? "Keeping your cards" : "Flip a card first";
  }
  byId("action").textContent = label;
  byId("action").setAttribute("aria-disabled", !ready);
}

function pressAction() {
  if (byId("action").getAttribute("aria-disabled") === "true") return;
  if (game.phase === "over") {
    startGame();
    return;
  }
  if (game.phase === "bust") {
    // Ignore an accidental double tap, so nobody misses the cards.
    if (millis() - bustTime < 500) return;
    turnCardsBack();
  } else {
    quitTurn();
  }
  if (game.phase !== "over") focusBoard();
}

function focusBoard() {
  cardButtons[focusCard].focus({ preventScroll: true });
}

function moveFocus(i) {
  cardButtons[focusCard].tabIndex = -1;
  focusCard = i;
  cardButtons[i].tabIndex = 0;
  cardButtons[i].focus();
}

function makeCardButtons() {
  for (let i = 0; i < CARDS_ON_TABLE; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => {
      moveFocus(i);
      if (yourMove()) flipCard(i);
    });
    byId("card-buttons").append(button);
    cardButtons.push(button);
  }

  byId("card-buttons").addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const column = focusCard % columns;
    let target = null;
    if (event.key === "ArrowLeft" && column > 0) target = focusCard - 1;
    if (event.key === "ArrowRight" && column < columns - 1) target = focusCard + 1;
    if (event.key === "ArrowUp") target = focusCard - columns;
    if (event.key === "ArrowDown") target = focusCard + columns;
    if (event.key === "Home") target = focusCard - column;
    if (event.key === "End") target = focusCard - column + columns - 1;
    if (event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") {
      event.preventDefault(); // don't scroll the page
      if (target !== null && target >= 0 && target < CARDS_ON_TABLE) moveFocus(target);
    }
    if (event.key.toLowerCase() === "q" && yourMove() && game.canQuit()) quitTurn();
  });
}

function showScreen(name) {
  byId("setup").hidden = name !== "setup";
  byId("game").hidden = name !== "game";
  window.scrollTo(0, 0);
}

// Close a popup when someone clicks or taps outside it. The press has to start
// outside too, so selecting text and letting go past the edge doesn't close it.
function closeOnClickOutside(popup) {
  const isOutside = (event) => {
    const box = popup.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
  };
  let startedOutside = false;
  popup.addEventListener("pointerdown", (event) => {
    startedOutside = isOutside(event);
  });
  popup.addEventListener("click", (event) => {
    // Only a click on the popup itself or its backdrop, not on its buttons
    if (event.target === popup && startedOutside && isOutside(event)) popup.close();
  });
}

function connectControls() {
  byId("setup-form").addEventListener("submit", (event) => {
    event.preventDefault();
    level = document.querySelector('input[name="level"]:checked').value;
    nextStep = null;
    startGame();
  });

  byId("action").addEventListener("click", pressAction);

  byId("new-game").addEventListener("click", () => {
    pauseNextStep();
    byId("resume").hidden = game.phase === "over";
    showScreen("setup");
    document.querySelector('input[name="level"]:checked').focus();
  });

  byId("resume").addEventListener("click", () => {
    showScreen("game");
    layoutBoard();
    focusBoard();
    resumeNextStep();
  });

  for (const button of document.querySelectorAll("[data-open-rules]")) {
    button.addEventListener("click", () => {
      pauseNextStep();
      byId("rules").showModal();
    });
  }
  byId("close-rules").addEventListener("click", () => byId("rules").close());
  closeOnClickOutside(byId("rules"));
  byId("rules").addEventListener("close", resumeNextStep);
}
