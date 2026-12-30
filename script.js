// 顯示本地日期，使用日期字串避免時區造成倒數天數偏差。
const todayDate = document.querySelector("#today-date");
const countdown = document.querySelector("#countdown");
const targetDate = "2027-01-16";

function getLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

todayDate.textContent = new Intl.DateTimeFormat("zh-TW", {
  year: "numeric",
  month: "long",
  day: "numeric",
}).format(new Date());

const daysLeft = Math.ceil(
  (Date.parse(`${targetDate}T00:00:00Z`) -
    Date.parse(`${getLocalDateString(new Date())}T00:00:00Z`)) /
    (24 * 60 * 60 * 1000),
);

if (daysLeft > 0) {
  countdown.innerHTML = `${daysLeft}<span>天</span>`;
} else if (daysLeft === 0) {
  countdown.innerHTML = `<span>就是今天！</span>`;
} else {
  countdown.innerHTML = `<span>已開始</span>`;
}

// 以 localStorage 保存清單，並在無法儲存時清楚提示使用者。
const storageKey = "study-dashboard-tasks";
const taskForm = document.querySelector("#todo-form");
const taskInput = document.querySelector("#task-input");
const subjectInput = document.querySelector("#subject");
const taskList = document.querySelector("#task-list");
const taskCount = document.querySelector("#task-count");
const emptyState = document.querySelector("#empty-state");
const formMessage = document.querySelector("#form-message");
let tasks = [];
let storageAvailable = true;

function loadTasks() {
  try {
    const savedTasks = localStorage.getItem(storageKey);
    if (!savedTasks) return [];

    const parsedTasks = JSON.parse(savedTasks);
    if (!Array.isArray(parsedTasks)) {
      throw new Error("任務資料格式錯誤");
    }

    return parsedTasks.filter(
      (task) =>
        task &&
        typeof task.id === "string" &&
        typeof task.subject === "string" &&
        typeof task.text === "string" &&
        typeof task.completed === "boolean",
    );
  } catch (error) {
    console.error("無法讀取已儲存的任務：", error);
    formMessage.textContent = "無法讀取儲存的清單，請確認瀏覽器儲存空間。";
    storageAvailable = false;
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
    storageAvailable = true;
    formMessage.textContent = "";
  } catch (error) {
    console.error("無法儲存任務：", error);
    storageAvailable = false;
    formMessage.textContent = "儲存失敗，請確認瀏覽器是否允許使用 localStorage。";
  }
}

function renderTasks() {
  taskList.replaceChildren();
  const remainingTasks = tasks.filter((task) => !task.completed).length;
  taskCount.textContent = `${remainingTasks} 項待完成`;
  emptyState.hidden = tasks.length > 0;

  tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = `task-item${task.completed ? " is-complete" : ""}`;

    const toggleButton = document.createElement("button");
    toggleButton.className = "task-toggle";
    toggleButton.type = "button";
    toggleButton.setAttribute(
      "aria-pressed",
      String(task.completed),
    );
    toggleButton.setAttribute(
      "aria-label",
      `${task.completed ? "標記未完成" : "標記完成"}：${task.subject}，${task.text}`,
    );

    const check = document.createElement("span");
    check.className = "task-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = task.completed ? "✓" : "";

    const copy = document.createElement("span");
    copy.className = "task-copy";
    const subject = document.createElement("span");
    subject.className = "task-subject";
    subject.textContent = task.subject;
    copy.append(subject, document.createTextNode(task.text));
    toggleButton.append(check, copy);
    toggleButton.addEventListener("click", () => {
      task.completed = !task.completed;
      saveTasks();
      renderTasks();
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "刪除";
    deleteButton.setAttribute("aria-label", `刪除：${task.subject}，${task.text}`);
    deleteButton.addEventListener("click", () => {
      tasks = tasks.filter((savedTask) => savedTask.id !== task.id);
      saveTasks();
      renderTasks();
    });

    item.append(toggleButton, deleteButton);
    taskList.append(item);
  });
}

tasks = loadTasks();
renderTasks();

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();

  if (!text) {
    formMessage.textContent = "請先輸入今日的讀書目標。";
    taskInput.focus();
    return;
  }

  tasks.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    subject: subjectInput.value,
    text,
    completed: false,
  });
  saveTasks();
  renderTasks();
  taskForm.reset();
  taskInput.focus();
});

taskInput.addEventListener("input", () => {
  if (formMessage.textContent === "請先輸入今日的讀書目標。") {
    formMessage.textContent = "";
  }
});

// 使用絕對時間計算剩餘秒數，避免背景分頁計時器延遲累積誤差。
const focusDuration = 25 * 60;
const breakDuration = 5 * 60;
const timerDisplay = document.querySelector("#timer-display");
const timerMode = document.querySelector("#timer-mode");
const timerHint = document.querySelector("#timer-hint");
const startPauseButton = document.querySelector("#start-pause");
const resetButton = document.querySelector("#reset-timer");
let isBreak = false;
let isRunning = false;
let remainingSeconds = focusDuration;
let endTime = 0;
let timerInterval = null;

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function renderTimer() {
  timerDisplay.textContent = formatTime(remainingSeconds);
  timerDisplay.setAttribute(
    "aria-label",
    `剩餘時間 ${Math.floor(remainingSeconds / 60)} 分 ${remainingSeconds % 60} 秒`,
  );
  timerMode.textContent = isBreak ? "休息時間" : "專注時間";
  startPauseButton.textContent = isRunning ? "暫停" : "開始";
}

function stopTimer() {
  if (timerInterval !== null) {
    window.clearInterval(timerInterval);
    timerInterval = null;
  }
  isRunning = false;
}

function updateTimer() {
  remainingSeconds = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));

  if (remainingSeconds === 0) {
    stopTimer();
    isBreak = !isBreak;
    remainingSeconds = isBreak ? breakDuration : focusDuration;
    timerHint.textContent = isBreak
      ? "專注時段完成了，起身休息一下吧。"
      : "休息結束，準備好開始下一輪專注了嗎？";
  }

  renderTimer();
}

startPauseButton.addEventListener("click", () => {
  if (isRunning) {
    remainingSeconds = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    stopTimer();
  } else {
    isRunning = true;
    endTime = Date.now() + remainingSeconds * 1000;
    timerInterval = window.setInterval(updateTimer, 250);
  }
  renderTimer();
});

resetButton.addEventListener("click", () => {
  stopTimer();
  isBreak = false;
  remainingSeconds = focusDuration;
  timerHint.textContent = "專心讀書 25 分鐘，接著好好休息。";
  renderTimer();
});

renderTimer();
