const STORAGE_KEY = "simple-vocab-practice-v1";

const els = {
  wordForm: document.querySelector("#wordForm"),
  lessonInput: document.querySelector("#lessonInput"),
  englishInput: document.querySelector("#englishInput"),
  meaningInput: document.querySelector("#meaningInput"),
  exampleInput: document.querySelector("#exampleInput"),
  bulkInput: document.querySelector("#bulkInput"),
  importBulkBtn: document.querySelector("#importBulkBtn"),
  bankList: document.querySelector("#bankList"),
  wordCount: document.querySelector("#wordCount"),
  clearAllBtn: document.querySelector("#clearAllBtn"),
  lessonFilter: document.querySelector("#lessonFilter"),
  quizSize: document.querySelector("#quizSize"),
  startQuizBtn: document.querySelector("#startQuizBtn"),
  quizStatus: document.querySelector("#quizStatus"),
  quizBox: document.querySelector("#quizBox"),
};

let bank = loadBank();
let currentQuiz = [];

function loadBank() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveBank() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bank));
}

function id() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getLessons() {
  return [...new Set(bank.map((item) => item.lesson))].sort((a, b) => a.localeCompare(b));
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function render() {
  els.wordCount.textContent = `${bank.length} 個單字`;
  renderLessons();
  renderBank();
}

function renderLessons() {
  const selected = els.lessonFilter.value || "all";
  const lessons = getLessons();
  els.lessonFilter.innerHTML = [
    `<option value="all">全部課別</option>`,
    ...lessons.map((lesson) => `<option value="${escapeHtml(lesson)}">${escapeHtml(lesson)}</option>`),
  ].join("");
  els.lessonFilter.value = selected === "all" || lessons.includes(selected) ? selected : "all";
}

function renderBank() {
  if (!bank.length) {
    els.bankList.className = "bank-list empty";
    els.bankList.textContent = "尚未加入單字";
    return;
  }

  els.bankList.className = "bank-list";
  els.bankList.innerHTML = bank
    .map(
      (item) => `
        <article class="word-card">
          <div>
            <strong>${escapeHtml(item.english)}</strong>
            <span>${escapeHtml(item.meaning)}</span>
            ${item.example ? `<small>${escapeHtml(item.example)}</small>` : ""}
          </div>
          <div class="word-actions">
            <span>${escapeHtml(item.lesson)}</span>
            <button class="ghost small" type="button" data-delete="${item.id}">刪除</button>
          </div>
        </article>
      `,
    )
    .join("");

  els.bankList.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      bank = bank.filter((item) => item.id !== button.dataset.delete);
      saveBank();
      render();
    });
  });
}

function addWord(word) {
  const english = word.english.trim();
  const meaning = word.meaning.trim();
  const lesson = word.lesson.trim() || "Lesson 1";
  if (!english || !meaning) return false;
  bank.push({
    id: id(),
    lesson,
    english,
    meaning,
    example: (word.example || "").trim(),
  });
  saveBank();
  return true;
}

function getQuizPool() {
  const lesson = els.lessonFilter.value;
  return lesson === "all" ? bank : bank.filter((item) => item.lesson === lesson);
}

function makeChoices(correct, pool) {
  const wrong = shuffle(pool.filter((item) => item.id !== correct.id && item.meaning !== correct.meaning))
    .slice(0, 3)
    .map((item) => item.meaning);
  return shuffle([correct.meaning, ...wrong]);
}

function startQuiz() {
  const pool = getQuizPool();
  if (pool.length < 2) {
    els.quizBox.className = "quiz-box empty";
    els.quizBox.textContent = "至少需要 2 個單字才能開始測驗。";
    return;
  }

  const size = Math.min(Math.max(1, Number(els.quizSize.value) || 1), pool.length);
  currentQuiz = shuffle(pool).slice(0, size).map((word) => ({
    ...word,
    choices: makeChoices(word, pool),
  }));
  els.quizStatus.textContent = `${currentQuiz.length} 題`;
  renderQuiz();
}

function renderQuiz() {
  els.quizBox.className = "quiz-box";
  els.quizBox.innerHTML = `
    <form id="quizForm" class="quiz-form">
      ${currentQuiz
        .map(
          (item, index) => `
            <fieldset class="quiz-item">
              <legend>${index + 1}. <strong>${escapeHtml(item.english)}</strong></legend>
              ${item.example ? `<p>${escapeHtml(item.example)}</p>` : ""}
              ${item.choices
                .map(
                  (choice) => `
                    <label class="choice">
                      <input type="radio" name="q-${item.id}" value="${escapeHtml(choice)}" />
                      <span>${escapeHtml(choice)}</span>
                    </label>
                  `,
                )
                .join("")}
            </fieldset>
          `,
        )
        .join("")}
      <button class="primary" type="submit">交卷</button>
    </form>
    <div id="resultBox" class="result"></div>
  `;

  document.querySelector("#quizForm").addEventListener("submit", gradeQuiz);
}

function gradeQuiz(event) {
  event.preventDefault();
  let score = 0;

  currentQuiz.forEach((item) => {
    const options = [...document.querySelectorAll(`input[name="q-${CSS.escape(item.id)}"]`)];
    options.forEach((input) => {
      const label = input.closest(".choice");
      label.classList.remove("correct", "wrong");
      if (input.value === item.meaning) label.classList.add("correct");
      if (input.checked && input.value !== item.meaning) label.classList.add("wrong");
    });
    const selected = options.find((input) => input.checked);
    if (selected?.value === item.meaning) score += 1;
  });

  document.querySelector("#resultBox").textContent = `得分：${score} / ${currentQuiz.length}`;
  els.quizStatus.textContent = `得分 ${score} / ${currentQuiz.length}`;
}

els.wordForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addWord({
    lesson: els.lessonInput.value,
    english: els.englishInput.value,
    meaning: els.meaningInput.value,
    example: els.exampleInput.value,
  });
  els.englishInput.value = "";
  els.meaningInput.value = "";
  els.exampleInput.value = "";
  els.englishInput.focus();
  render();
});

els.importBulkBtn.addEventListener("click", () => {
  const lines = els.bulkInput.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let added = 0;
  lines.forEach((line) => {
    const [english = "", meaning = "", lesson = els.lessonInput.value] = line.split(",").map((part) => part.trim());
    if (addWord({ english, meaning, lesson })) added += 1;
  });
  els.bulkInput.value = "";
  render();
  els.quizStatus.textContent = `已加入 ${added} 個單字`;
});

els.clearAllBtn.addEventListener("click", () => {
  if (!bank.length || !confirm("確定清空所有單字？")) return;
  bank = [];
  currentQuiz = [];
  saveBank();
  render();
  els.quizStatus.textContent = "尚未開始";
  els.quizBox.className = "quiz-box empty";
  els.quizBox.textContent = "請先在左側加入單字，再開始測驗。";
});

els.startQuizBtn.addEventListener("click", startQuiz);
render();
