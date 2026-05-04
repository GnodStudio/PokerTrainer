const suits = [
  { key: "s", label: "♠", red: false },
  { key: "h", label: "♥", red: true },
  { key: "d", label: "♦", red: true },
  { key: "c", label: "♣", red: false },
];

const ranks = [
  { key: "2", value: 2 },
  { key: "3", value: 3 },
  { key: "4", value: 4 },
  { key: "5", value: 5 },
  { key: "6", value: 6 },
  { key: "7", value: 7 },
  { key: "8", value: 8 },
  { key: "9", value: 9 },
  { key: "T", value: 10 },
  { key: "J", value: 11 },
  { key: "Q", value: 12 },
  { key: "K", value: 13 },
  { key: "A", value: 14 },
];

const streetNames = {
  preflop: "翻牌前",
  flop: "翻牌",
  turn: "转牌",
  river: "河牌",
  showdown: "摊牌",
};

const streetEnglish = {
  preflop: "Preflop",
  flop: "Flop",
  turn: "Turn",
  river: "River",
  showdown: "Showdown",
};

const rankNames = [
  "高牌",
  "一对",
  "两对",
  "三条",
  "顺子",
  "同花",
  "葫芦",
  "四条",
  "同花顺",
];

const state = {
  deck: [],
  hero: [],
  board: [],
  opponents: [],
  street: "preflop",
  chips: 1000,
  pot: 0,
  currentBet: 20,
  handNumber: 0,
  equity: 0,
  advice: "call",
  history: [],
  locked: false,
};

const els = {
  chips: document.querySelector("#chips-value"),
  pot: document.querySelector("#pot-value"),
  equity: document.querySelector("#equity-value"),
  opponents: document.querySelector("#opponents"),
  board: document.querySelector("#board-cards"),
  hero: document.querySelector("#hero-cards"),
  handRank: document.querySelector("#hand-rank"),
  streetLabel: document.querySelector("#street-label"),
  streetValue: document.querySelector("#street-value"),
  activeOpponents: document.querySelector("#active-opponents-value"),
  advice: document.querySelector("#advice-value"),
  banner: document.querySelector("#decision-banner"),
  lesson: document.querySelector("#lesson-copy"),
  history: document.querySelector("#history-list"),
  progress: document.querySelector("#progress-bar"),
  newHand: document.querySelector("#new-hand-button"),
  fold: document.querySelector("#fold-button"),
  call: document.querySelector("#call-button"),
  raise: document.querySelector("#raise-button"),
  tabs: document.querySelectorAll(".tab"),
};

function buildDeck() {
  return suits.flatMap((suit) =>
    ranks.map((rank) => ({
      rank: rank.key,
      value: rank.value,
      suit: suit.key,
      suitLabel: suit.label,
      red: suit.red,
      id: `${rank.key}${suit.key}`,
    })),
  );
}

function shuffle(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function draw(count) {
  return state.deck.splice(0, count);
}

function startHand() {
  state.deck = shuffle(buildDeck());
  state.hero = draw(2);
  state.board = [];
  state.opponents = Array.from({ length: 3 }, (_, index) => ({
    name: ["紧手", "激进", "跟注站"][index],
    cards: draw(2),
    folded: false,
  }));
  state.street = "preflop";
  state.pot = 45;
  state.currentBet = 20;
  state.handNumber += 1;
  state.locked = false;
  updateTrainer();
  render();
}

function cardHtml(card, hidden = false) {
  if (hidden) {
    return '<div class="card back" aria-label="暗牌"></div>';
  }
  return `
    <div class="card ${card.red ? "red" : ""}" aria-label="${card.rank}${card.suitLabel}">
      <span class="rank">${card.rank}</span>
      <span class="suit">${card.suitLabel}</span>
    </div>
  `;
}

function placeholders(count) {
  return Array.from({ length: count }, () => '<div class="placeholder-card" aria-hidden="true"></div>').join("");
}

function render() {
  els.chips.textContent = state.chips.toLocaleString("zh-CN");
  els.pot.textContent = state.pot.toLocaleString("zh-CN");
  els.equity.textContent = `${Math.round(state.equity * 100)}%`;
  els.advice.textContent = actionLabel(state.advice);
  els.streetLabel.textContent = streetNames[state.street];
  els.streetValue.textContent = streetEnglish[state.street];
  els.activeOpponents.textContent = `${activeOpponents().length} 人`;
  els.hero.innerHTML = state.hero.map((card) => cardHtml(card)).join("");
  els.board.innerHTML = state.board.map((card) => cardHtml(card)).join("") + placeholders(5 - state.board.length);
  els.handRank.textContent = describeCurrentHand();
  els.opponents.innerHTML = state.opponents
    .map(
      (opponent, index) => `
        <div class="opponent ${opponent.folded ? "folded" : ""}">
          <div class="avatar">${index + 1}</div>
          <strong>${opponent.name}</strong>
          <span>${opponent.folded ? "已弃牌" : "牌局中"}</span>
        </div>
      `,
    )
    .join("");
  els.progress.style.width = `${progressPercent()}%`;
  renderHistory();
  setButtonsDisabled(state.locked);
}

function updateTrainer() {
  state.equity = estimateEquity(360);
  state.advice = recommendAction();
  els.lesson.textContent = lessonCopy();
}

function activeOpponents() {
  return state.opponents.filter((opponent) => !opponent.folded);
}

function progressPercent() {
  return { preflop: 18, flop: 44, turn: 68, river: 86, showdown: 100 }[state.street];
}

function describeCurrentHand() {
  if (state.board.length < 3) {
    return preflopName(state.hero);
  }
  return rankNames[evaluateHand([...state.hero, ...state.board]).category];
}

function preflopName(cards) {
  const [a, b] = [...cards].sort((x, y) => y.value - x.value);
  if (a.value === b.value) return `${a.rank}${b.rank} 口袋对子`;
  return `${a.rank}${b.rank}${a.suit === b.suit ? " 同花" : " 不同花"}`;
}

function recommendAction() {
  const equity = state.equity;
  const opponents = activeOpponents().length || 1;
  const pressure = opponents > 2 ? 0.04 : 0;
  const strongLine = state.street === "preflop" ? 0.53 : 0.58;
  const playableLine = state.street === "preflop" ? 0.35 : 0.38;

  if (equity >= strongLine + pressure) return "raise";
  if (equity >= playableLine + pressure) return "call";
  return "fold";
}

function lessonCopy() {
  const percent = Math.round(state.equity * 100);
  if (state.street === "preflop") {
    return `当前起手牌约 ${percent}% 胜率。多人底池里，边缘牌要少支付，大牌和强同花高张可以主动加压。`;
  }
  if (state.street === "flop") {
    return `翻牌后约 ${percent}% 胜率。留意成牌、听牌和公共牌湿度；强听牌可以半诈唬，弱成牌更适合控池。`;
  }
  if (state.street === "turn") {
    return `转牌后约 ${percent}% 胜率。牌面范围收窄，继续下注要能代表强牌或拥有足够补牌。`;
  }
  if (state.street === "river") {
    return `河牌约 ${percent}% 胜率。没有未来补牌，行动重点变成价值下注、抓诈唬或及时放弃。`;
  }
  return "查看摊牌结果，复盘你的每一次行动是否符合胜率和底池压力。";
}

function actionLabel(action) {
  return { fold: "弃牌", call: "跟注", raise: "加注" }[action];
}

function handleAction(action) {
  if (state.locked) return;
  const isBest = action === state.advice;
  const delta = chipDelta(action, isBest);
  state.chips = Math.max(0, state.chips + delta);
  if (action !== "fold") {
    state.pot += action === "raise" ? state.currentBet * 3 : state.currentBet;
  }
  state.history.unshift(`${streetNames[state.street]}：${actionLabel(action)}，${isBest ? "好决策" : `建议${actionLabel(state.advice)}`}`);
  state.history = state.history.slice(0, 7);
  showFeedback(action, isBest, delta);

  if (action === "fold" || state.street === "river") {
    finishHand(action, isBest);
    return;
  }

  advanceStreet();
  opponentResponses(action);
  updateTrainer();
  render();
}

function chipDelta(action, isBest) {
  if (action === "fold") return isBest ? 6 : -10;
  if (action === "call") return isBest ? 14 : -16;
  return isBest ? 28 : -24;
}

function showFeedback(action, isBest, delta) {
  els.banner.className = `decision-banner ${isBest ? "good" : "warn"}`;
  const sign = delta >= 0 ? "+" : "";
  els.banner.textContent = isBest
    ? `不错：${actionLabel(action)}符合当前胜率和底池压力，训练分 ${sign}${delta}。`
    : `这手更推荐${actionLabel(state.advice)}。你的选择训练分 ${sign}${delta}，重点复盘胜率阈值。`;
}

function finishHand(action, isBest) {
  state.locked = true;
  if (action !== "fold") {
    const result = showdownResult();
    const reward = result === "win" ? Math.round(state.pot * 0.35) : result === "tie" ? 0 : -Math.round(state.pot * 0.22);
    state.chips = Math.max(0, state.chips + reward);
    els.banner.className = `decision-banner ${result === "win" ? "good" : result === "tie" ? "warn" : "bad"}`;
    els.banner.textContent = `摊牌${result === "win" ? "获胜" : result === "tie" ? "平分" : "落败"}：${describeShowdown()}，筹码 ${reward >= 0 ? "+" : ""}${reward}。`;
  }
  render();
  window.setTimeout(startHand, 2200);
}

function advanceStreet() {
  if (state.street === "preflop") {
    state.board.push(...draw(3));
    state.street = "flop";
  } else if (state.street === "flop") {
    state.board.push(...draw(1));
    state.street = "turn";
  } else if (state.street === "turn") {
    state.board.push(...draw(1));
    state.street = "river";
  }
}

function opponentResponses(action) {
  state.opponents.forEach((opponent, index) => {
    if (opponent.folded) return;
    const foldChance = action === "raise" ? 0.38 + index * 0.06 : 0.12;
    if (Math.random() < foldChance && activeOpponents().length > 1) {
      opponent.folded = true;
    }
  });
}

function showdownResult() {
  while (state.board.length < 5) {
    state.board.push(...draw(1));
  }
  state.street = "showdown";
  const heroScore = evaluateHand([...state.hero, ...state.board]);
  const enemyScores = activeOpponents().map((opponent) => evaluateHand([...opponent.cards, ...state.board]));
  const bestEnemy = enemyScores.sort(compareScores).at(-1);
  if (!bestEnemy) return "win";
  const comparison = compareScores(heroScore, bestEnemy);
  if (comparison > 0) return "win";
  if (comparison === 0) return "tie";
  return "lose";
}

function describeShowdown() {
  const heroScore = evaluateHand([...state.hero, ...state.board]);
  return `你是${rankNames[heroScore.category]}`;
}

function estimateEquity(iterations) {
  const used = new Set([...state.hero, ...state.board, ...state.opponents.flatMap((opponent) => opponent.cards)].map((card) => card.id));
  const knownOpponents = activeOpponents().length;
  let wins = 0;
  let ties = 0;

  for (let i = 0; i < iterations; i += 1) {
    const simDeck = shuffle(buildDeck().filter((card) => !used.has(card.id)));
    const board = [...state.board];
    while (board.length < 5) board.push(simDeck.pop());

    const heroScore = evaluateHand([...state.hero, ...board]);
    const scores = [];
    for (let o = 0; o < knownOpponents; o += 1) {
      scores.push(evaluateHand([simDeck.pop(), simDeck.pop(), ...board]));
    }
    const bestEnemy = scores.sort(compareScores).at(-1);
    const comparison = bestEnemy ? compareScores(heroScore, bestEnemy) : 1;
    if (comparison > 0) wins += 1;
    if (comparison === 0) ties += 1;
  }

  return (wins + ties * 0.5) / iterations;
}

function evaluateHand(cards) {
  const combos = combinations(cards, 5);
  return combos.map(scoreFive).sort(compareScores).at(-1);
}

function combinations(cards, size) {
  const result = [];
  function walk(start, combo) {
    if (combo.length === size) {
      result.push(combo);
      return;
    }
    for (let i = start; i <= cards.length - (size - combo.length); i += 1) {
      walk(i + 1, [...combo, cards[i]]);
    }
  }
  walk(0, []);
  return result;
}

function scoreFive(cards) {
  const values = cards.map((card) => card.value).sort((a, b) => b - a);
  const counts = values.reduce((map, value) => map.set(value, (map.get(value) || 0) + 1), new Map());
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const straightHigh = getStraightHigh(values);

  if (flush && straightHigh) return { category: 8, tiebreakers: [straightHigh] };
  if (groups[0][1] === 4) return { category: 7, tiebreakers: [groups[0][0], groups[1][0]] };
  if (groups[0][1] === 3 && groups[1][1] === 2) return { category: 6, tiebreakers: [groups[0][0], groups[1][0]] };
  if (flush) return { category: 5, tiebreakers: values };
  if (straightHigh) return { category: 4, tiebreakers: [straightHigh] };
  if (groups[0][1] === 3) {
    return { category: 3, tiebreakers: [groups[0][0], ...groups.slice(1).map(([value]) => value).sort((a, b) => b - a)] };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return { category: 2, tiebreakers: [groups[0][0], groups[1][0], groups[2][0]] };
  }
  if (groups[0][1] === 2) {
    return { category: 1, tiebreakers: [groups[0][0], ...groups.slice(1).map(([value]) => value).sort((a, b) => b - a)] };
  }
  return { category: 0, tiebreakers: values };
}

function getStraightHigh(values) {
  const unique = [...new Set(values)].sort((a, b) => b - a);
  if (unique.includes(14)) unique.push(1);
  for (let i = 0; i <= unique.length - 5; i += 1) {
    const run = unique.slice(i, i + 5);
    if (run[0] - run[4] === 4) return run[0];
  }
  return 0;
}

function compareScores(a, b) {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  if (a.category !== b.category) return a.category - b.category;
  for (let i = 0; i < Math.max(a.tiebreakers.length, b.tiebreakers.length); i += 1) {
    const diff = (a.tiebreakers[i] || 0) - (b.tiebreakers[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function renderHistory() {
  if (!state.history.length) {
    els.history.innerHTML = "<li>完成行动后会显示复盘记录。</li>";
    return;
  }
  els.history.innerHTML = state.history.map((item) => `<li>${item}</li>`).join("");
}

function setButtonsDisabled(disabled) {
  [els.fold, els.call, els.raise].forEach((button) => {
    button.disabled = disabled;
  });
}

els.fold.addEventListener("click", () => handleAction("fold"));
els.call.addEventListener("click", () => handleAction("call"));
els.raise.addEventListener("click", () => handleAction("raise"));
els.newHand.addEventListener("click", startHand);

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelector(".tab.active").classList.remove("active");
    document.querySelector(".tab-page.active").classList.remove("active");
    tab.classList.add("active");
    document.querySelector(`#${tab.dataset.tab}-page`).classList.add("active");
  });
});

startHand();
