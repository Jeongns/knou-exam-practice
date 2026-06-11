const STORAGE_KEY = "examPracticeStats.v1";

const questions = Array.isArray(window.QUESTIONS) ? window.QUESTIONS : [];
const elements = {
  setupView: document.getElementById("setupView"),
  practiceView: document.getElementById("practiceView"),
  resultView: document.getElementById("resultView"),
  subjectFilter: document.getElementById("subjectFilter"),
  yearFilter: document.getElementById("yearFilter"),
  countFilter: document.getElementById("countFilter"),
  shuffleToggle: document.getElementById("shuffleToggle"),
  wrongOnlyToggle: document.getElementById("wrongOnlyToggle"),
  startButton: document.getElementById("startButton"),
  resetStatsButton: document.getElementById("resetStatsButton"),
  subjectOverview: document.getElementById("subjectOverview"),
  totalAttempts: document.getElementById("totalAttempts"),
  accuracyRate: document.getElementById("accuracyRate"),
  wrongCount: document.getElementById("wrongCount"),
  backButton: document.getElementById("backButton"),
  progressText: document.getElementById("progressText"),
  questionMeta: document.getElementById("questionMeta"),
  progressBar: document.getElementById("progressBar"),
  commonBlock: document.getElementById("commonBlock"),
  questionTitle: document.getElementById("questionTitle"),
  questionText: document.getElementById("questionText"),
  choices: document.getElementById("choices"),
  feedback: document.getElementById("feedback"),
  previousButton: document.getElementById("previousButton"),
  skipButton: document.getElementById("skipButton"),
  nextButton: document.getElementById("nextButton"),
  sourceImages: document.getElementById("sourceImages"),
  imageCount: document.getElementById("imageCount"),
  resultTitle: document.getElementById("resultTitle"),
  resultCorrect: document.getElementById("resultCorrect"),
  resultWrong: document.getElementById("resultWrong"),
  resultSkipped: document.getElementById("resultSkipped"),
  retryWrongButton: document.getElementById("retryWrongButton"),
  finishButton: document.getElementById("finishButton"),
};

const state = {
  stats: loadStats(),
  session: [],
  responses: [],
  currentIndex: 0,
  checked: false,
  selected: null,
  result: {
    correct: 0,
    wrong: 0,
    skipped: 0,
    missed: [],
  },
};

function loadStats() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && parsed.byId ? parsed : { byId: {} };
  } catch {
    return { byId: {} };
  }
}

function saveStats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats));
}

function unique(values) {
  return Array.from(new Set(values)).sort((a, b) => String(a).localeCompare(String(b), "ko"));
}

function shuffle(items) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function show(view) {
  elements.setupView.classList.toggle("is-hidden", view !== "setup");
  elements.practiceView.classList.toggle("is-hidden", view !== "practice");
  elements.resultView.classList.toggle("is-hidden", view !== "result");
}

function normalizeInlineText(text) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return "";

  const merged = lines.reduce((result, line) => {
    if (!result) return line;
    return result + (shouldJoinWithoutSpace(result, line) ? "" : " ") + line;
  }, "");

  return merged
    .replace(/\s+([,.;:!?)}\]])/g, "$1")
    .replace(/([({\[])\s+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function shouldJoinWithoutSpace(previous, next) {
  const prev = previous.trim();
  const current = next.trim();
  if (!prev || !current) return false;

  const prevChar = prev.at(-1);
  const nextChar = current.at(0);
  if ((isHangul(prevChar) || /[)}\]]/.test(prevChar)) && startsWithBoundMorpheme(current)) {
    return true;
  }

  if (!isHangul(prevChar) || !isHangul(nextChar)) {
    return false;
  }

  const lastToken = prev.split(/\s+/).at(-1) || "";
  if (lastToken.length <= 1) {
    return true;
  }

  return startsWithBoundMorpheme(current);
}

function startsWithBoundMorpheme(text) {
  const single = ["는", "은", "이", "가", "을", "를", "와", "과", "도", "만", "에", "의", "로"];
  if (single.includes(text.at(0)) && hasBoundaryAfter(text, 1)) {
    return true;
  }

  const multi = ["으로", "부터", "까지", "처럼", "보다는", "보다", "다는", "다고", "이며", "하며", "하고", "하게", "되는", "된", "한", "해"];
  return multi.some((morpheme) => text.startsWith(morpheme) && hasBoundaryAfter(text, morpheme.length));
}

function hasBoundaryAfter(text, index) {
  return index >= text.length || /\s|[,.;:!?)}\]]/.test(text.at(index));
}

function isHangul(value) {
  return /^[가-힣]$/.test(value);
}

function isCodeLike(lines) {
  const usefulLines = lines.filter((line) => line.trim());
  if (usefulLines.length < 3) return false;
  const indented = usefulLines.filter((line) => /^\s{2,}\S/.test(line)).length;
  const codeTokens = usefulLines.filter((line) => /;|P\(|V\(|repeat|until|while|for\b/i.test(line)).length;
  return indented >= 2 && codeTokens >= 1;
}

function renderTextBlock(container, text) {
  container.innerHTML = "";
  const blocks = text.trim().split(/\n\s*\n/).filter(Boolean);
  for (const block of blocks) {
    const lines = block.split("\n");
    if (isCodeLike(lines)) {
      const pre = document.createElement("pre");
      pre.className = "text-pre";
      pre.textContent = lines.map((line) => line.replace(/\s+$/, "")).join("\n").trim();
      container.appendChild(pre);
      continue;
    }

    const paragraph = document.createElement("p");
    paragraph.className = "text-paragraph";
    paragraph.textContent = normalizeInlineText(block);
    container.appendChild(paragraph);
  }
}

function initFilters() {
  const subjects = unique(questions.map((question) => question.subject));
  elements.subjectFilter.innerHTML = `<option value="all">전체</option>${subjects
    .map((subject) => `<option value="${subject}">${subject}</option>`)
    .join("")}`;
  updateYearOptions();
}

function updateYearOptions() {
  const selectedSubject = elements.subjectFilter.value;
  const source = selectedSubject === "all"
    ? questions
    : questions.filter((question) => question.subject === selectedSubject);
  const years = unique(source.map((question) => question.year));
  const current = elements.yearFilter.value;
  elements.yearFilter.innerHTML = `<option value="all">전체</option>${years
    .map((year) => `<option value="${year}">${year}</option>`)
    .join("")}`;
  if (years.map(String).includes(current)) {
    elements.yearFilter.value = current;
  }
}

function filteredQuestions() {
  const subject = elements.subjectFilter.value;
  const year = elements.yearFilter.value;
  const wrongOnly = elements.wrongOnlyToggle.checked;
  return questions.filter((question) => {
    if (subject !== "all" && question.subject !== subject) return false;
    if (year !== "all" && String(question.year) !== year) return false;
    if (wrongOnly) {
      const record = state.stats.byId[question.id];
      return record && record.lastResult === "wrong";
    }
    return true;
  });
}

function renderOverview() {
  const rows = [];
  const subjects = unique(questions.map((question) => question.subject));
  for (const subject of subjects) {
    const subjectQuestions = questions.filter((question) => question.subject === subject);
    const years = unique(subjectQuestions.map((question) => question.year));
    rows.push(`
      <div class="subject-row">
        <div>
          <strong>${subject}</strong>
          <span>${years.join(", ")}년</span>
        </div>
        <strong>${subjectQuestions.length}문항</strong>
      </div>
    `);
  }
  elements.subjectOverview.innerHTML = rows.join("");
}

function renderStats() {
  const records = Object.values(state.stats.byId);
  const attempts = records.reduce((sum, record) => sum + record.attempts, 0);
  const correct = records.reduce((sum, record) => sum + record.correct, 0);
  const wrong = records.filter((record) => record.lastResult === "wrong").length;
  elements.totalAttempts.textContent = attempts.toLocaleString("ko-KR");
  elements.accuracyRate.textContent = attempts ? `${Math.round((correct / attempts) * 100)}%` : "0%";
  elements.wrongCount.textContent = wrong.toLocaleString("ko-KR");
}

function renderStartState() {
  const count = filteredQuestions().length;
  elements.startButton.disabled = count === 0;
  elements.startButton.textContent = count === 0 ? "문항 없음" : "시작";
}

function startPractice(list = null) {
  let selected = list || filteredQuestions();
  if (elements.shuffleToggle.checked && !list) {
    selected = shuffle(selected);
  }
  const countValue = elements.countFilter.value;
  if (!list && countValue !== "all") {
    selected = selected.slice(0, Number(countValue));
  }
  if (!selected.length) {
    return;
  }
  state.session = selected;
  state.responses = Array(selected.length).fill(null);
  state.currentIndex = 0;
  state.checked = false;
  state.selected = null;
  state.result = { correct: 0, wrong: 0, skipped: 0, missed: [] };
  show("practice");
  renderQuestion();
}

function currentQuestion() {
  return state.session[state.currentIndex];
}

function renderQuestion() {
  const question = currentQuestion();
  const response = state.responses[state.currentIndex];
  state.checked = response ? response.status === "answered" : false;
  state.selected = response && response.status === "answered" ? response.selected : null;
  const current = state.currentIndex + 1;
  const total = state.session.length;
  const progress = Math.round((state.currentIndex / total) * 100);

  elements.progressText.textContent = `${current} / ${total}`;
  elements.questionMeta.textContent = `${question.year} ${question.subject} ${question.number}번`;
  elements.progressBar.style.width = `${progress}%`;
  elements.questionTitle.textContent = `${question.number}번`;
  renderTextBlock(elements.questionText, question.question);

  if (question.common) {
    renderTextBlock(elements.commonBlock, question.common);
    elements.commonBlock.classList.remove("is-hidden");
  } else {
    elements.commonBlock.innerHTML = "";
    elements.commonBlock.classList.add("is-hidden");
  }

  elements.choices.innerHTML = "";
  for (const choice of question.choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button";
    button.dataset.symbol = choice.symbol;
    button.innerHTML = `<span class="choice-symbol">${choice.symbol}</span><span class="choice-text"></span>`;
    button.querySelector(".choice-text").textContent = normalizeInlineText(choice.text);
    button.addEventListener("click", () => grade(choice.symbol));
    elements.choices.appendChild(button);
  }

  elements.previousButton.disabled = state.currentIndex === 0;
  elements.feedback.className = "feedback is-hidden";
  elements.feedback.textContent = "";
  elements.nextButton.disabled = true;
  if (response && response.status === "answered") {
    renderChoiceResult(question, response.selected);
    renderFeedback(question, response.correct);
    elements.nextButton.disabled = false;
  }
  renderImages(question);
}

function renderImages(question) {
  elements.imageCount.textContent = `${question.images.length}개`;
  elements.sourceImages.innerHTML = "";
  for (const image of question.images) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = `${question.year} ${question.subject} ${question.number}번 원문`;
    img.loading = "lazy";
    elements.sourceImages.appendChild(img);
  }
}

function grade(symbol) {
  if (state.checked) return;
  const question = currentQuestion();
  const previous = state.responses[state.currentIndex];
  const correct = question.answers.includes(symbol);
  state.checked = true;
  state.selected = symbol;
  state.responses[state.currentIndex] = { status: "answered", selected: symbol, correct };

  if (previous && previous.status === "skipped") {
    state.result.skipped = Math.max(0, state.result.skipped - 1);
  }

  if (correct) {
    state.result.correct += 1;
  } else {
    state.result.wrong += 1;
    state.result.missed.push(question);
  }

  recordAnswer(question.id, correct);
  renderChoiceResult(question, symbol);
  renderFeedback(question, correct);
  elements.nextButton.disabled = false;
  renderStats();
}

function recordAnswer(id, correct) {
  const previous = state.stats.byId[id] || { attempts: 0, correct: 0, wrong: 0, lastResult: null, lastAt: null };
  previous.attempts += 1;
  if (correct) {
    previous.correct += 1;
    previous.lastResult = "correct";
  } else {
    previous.wrong += 1;
    previous.lastResult = "wrong";
  }
  previous.lastAt = new Date().toISOString();
  state.stats.byId[id] = previous;
  saveStats();
}

function renderChoiceResult(question, selected) {
  const buttons = elements.choices.querySelectorAll(".choice-button");
  for (const button of buttons) {
    const symbol = button.dataset.symbol;
    button.disabled = true;
    if (question.answers.includes(symbol)) {
      button.classList.add("is-correct");
    } else if (symbol === selected) {
      button.classList.add("is-wrong");
    }
  }
}

function renderFeedback(question, correct) {
  elements.feedback.classList.remove("is-hidden", "correct", "wrong");
  elements.feedback.classList.add(correct ? "correct" : "wrong");
  const answerText = question.answers.join(", ");
  elements.feedback.textContent = correct ? `정답입니다. 정답: ${answerText}` : `오답입니다. 정답: ${answerText}`;
}

function skipQuestion() {
  const response = state.responses[state.currentIndex];
  if (!state.checked && (!response || response.status !== "skipped")) {
    state.responses[state.currentIndex] = { status: "skipped" };
    state.result.skipped += 1;
  }
  moveNext();
}

function movePrevious() {
  if (state.currentIndex === 0) {
    return;
  }
  state.currentIndex -= 1;
  renderQuestion();
}

function moveNext() {
  if (state.currentIndex + 1 >= state.session.length) {
    showResult();
    return;
  }
  state.currentIndex += 1;
  renderQuestion();
}

function showResult() {
  elements.progressBar.style.width = "100%";
  elements.resultTitle.textContent = `${state.session.length}문항 완료`;
  elements.resultCorrect.textContent = state.result.correct;
  elements.resultWrong.textContent = state.result.wrong;
  elements.resultSkipped.textContent = state.result.skipped;
  elements.retryWrongButton.disabled = state.result.missed.length === 0;
  show("result");
  renderStats();
  renderStartState();
}

function resetStats() {
  if (!confirm("학습 기록을 초기화할까요?")) {
    return;
  }
  state.stats = { byId: {} };
  saveStats();
  renderStats();
  renderStartState();
}

function bindEvents() {
  elements.subjectFilter.addEventListener("change", () => {
    updateYearOptions();
    renderStartState();
  });
  elements.yearFilter.addEventListener("change", renderStartState);
  elements.wrongOnlyToggle.addEventListener("change", renderStartState);
  elements.countFilter.addEventListener("change", renderStartState);
  elements.startButton.addEventListener("click", () => startPractice());
  elements.resetStatsButton.addEventListener("click", resetStats);
  elements.backButton.addEventListener("click", () => {
    show("setup");
    renderStartState();
  });
  elements.skipButton.addEventListener("click", skipQuestion);
  elements.previousButton.addEventListener("click", movePrevious);
  elements.nextButton.addEventListener("click", moveNext);
  elements.finishButton.addEventListener("click", () => {
    show("setup");
    renderStartState();
  });
  elements.retryWrongButton.addEventListener("click", () => {
    startPractice(state.result.missed.slice());
  });
}

function init() {
  if (!questions.length) {
    document.body.innerHTML = "<main class=\"workspace\"><section class=\"panel\"><h1>문제 데이터를 찾지 못했습니다</h1></section></main>";
    return;
  }
  initFilters();
  renderOverview();
  renderStats();
  renderStartState();
  bindEvents();
}

init();
