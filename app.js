const STORAGE_KEY = "daymark-tasks-v1";
const THEME_KEY = "daymark-theme-v1";

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const priorityInput = document.querySelector("#priorityInput");
const taskList = document.querySelector("#taskList");
const viewTitle = document.querySelector("#viewTitle");
const dateLabel = document.querySelector("#dateLabel");
const progressRing = document.querySelector("#progressRing");
const progressPercent = document.querySelector("#progressPercent");
const timerDisplay = document.querySelector("#timer");
const timerToggle = document.querySelector("#timerToggle");
const resetTimer = document.querySelector("#resetTimer");
const focusTask = document.querySelector("#focusTask");
const toast = document.querySelector("#toast");

let tasks = loadTasks();
let currentView = "today";
let focusTaskId = null;
let secondsLeft = 25 * 60;
let timerInterval = null;

function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function isToday(task) {
  return task.createdAt === new Date().toISOString().slice(0, 10);
}

function render() {
  const visibleTasks = tasks.filter((task) => currentView === "completed" ? task.completed : isToday(task));
  const todaysTasks = tasks.filter(isToday);
  const completedToday = todaysTasks.filter((task) => task.completed).length;
  const percent = todaysTasks.length ? Math.round((completedToday / todaysTasks.length) * 100) : 0;

  progressPercent.textContent = `${percent}%`;
  progressRing.style.setProperty("--progress", `${percent * 3.6}deg`);

  if (!visibleTasks.length) {
    taskList.innerHTML = `<div class="empty-state">${currentView === "completed" ? "No completed tasks yet." : "Your day is clear. Add a task to begin."}</div>`;
    return;
  }

  taskList.innerHTML = visibleTasks.map((task) => `
    <article class="task ${task.completed ? "completed" : ""}" data-id="${task.id}">
      <button class="check" type="button" data-action="toggle" aria-label="${task.completed ? "Mark incomplete" : "Mark complete"}">${task.completed ? "✓" : ""}</button>
      <span class="task-name">${escapeHtml(task.name)}</span>
      <span class="priority ${task.priority}" title="${task.priority} priority"></span>
      <span class="task-actions">
        ${task.completed ? "" : `<button type="button" data-action="focus" aria-label="Focus on task" title="Focus">▶</button>`}
        <button type="button" data-action="delete" aria-label="Delete task" title="Delete">×</button>
      </span>
    </article>
  `).join("");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 1800);
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = taskInput.value.trim();
  if (!name) {
    taskInput.focus();
    return;
  }

  tasks.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name,
    priority: priorityInput.value,
    completed: false,
    createdAt: new Date().toISOString().slice(0, 10),
  });
  taskInput.value = "";
  saveTasks();
  render();
  showToast("Task added");
});

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  const taskElement = event.target.closest(".task");
  if (!button || !taskElement) return;

  const taskId = taskElement.dataset.id;
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  if (button.dataset.action === "toggle") {
    task.completed = !task.completed;
    saveTasks();
    render();
    showToast(task.completed ? "Marked complete" : "Moved back to today");
  } else if (button.dataset.action === "delete") {
    tasks = tasks.filter((item) => item.id !== taskId);
    if (focusTaskId === taskId) resetFocus();
    saveTasks();
    render();
    showToast("Task deleted");
  } else if (button.dataset.action === "focus") {
    focusTaskId = taskId;
    focusTask.textContent = task.name;
    resetTimerState();
    showToast("Focus task selected");
  }
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    currentView = button.dataset.view;
    viewTitle.textContent = currentView === "completed" ? "Completed" : greeting();
    render();
  });
});

document.querySelectorAll(".theme-dot").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".theme-dot").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    applyTheme(button.dataset.theme);
  });
});

timerToggle.addEventListener("click", () => {
  if (timerInterval) {
    stopTimer();
    timerToggle.textContent = "Resume focus";
  } else {
    timerInterval = window.setInterval(() => {
      secondsLeft -= 1;
      updateTimer();
      if (secondsLeft <= 0) {
        stopTimer();
        timerToggle.textContent = "Start focus";
        showToast("Focus session complete");
        if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
      }
    }, 1000);
    timerToggle.textContent = "Pause";
  }
});

resetTimer.addEventListener("click", resetTimerState);

function resetTimerState() {
  stopTimer();
  secondsLeft = 25 * 60;
  updateTimer();
  timerToggle.textContent = "Start focus";
}

function resetFocus() {
  focusTaskId = null;
  focusTask.textContent = "Choose a task to begin";
  resetTimerState();
}

function stopTimer() {
  window.clearInterval(timerInterval);
  timerInterval = null;
}

function updateTimer() {
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  document.title = timerInterval ? `${timerDisplay.textContent} · Daymark` : "Daymark";
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
  document.querySelector('meta[name="theme-color"]').content =
    theme === "dark" ? "#171916" : theme === "cool" ? "#edf2f1" : "#f4efe5";
}

const savedTheme = localStorage.getItem(THEME_KEY) || "warm";
applyTheme(savedTheme);
document.querySelectorAll(".theme-dot").forEach((button) => {
  button.classList.toggle("active", button.dataset.theme === savedTheme);
});

const today = new Date();
dateLabel.textContent = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
}).format(today);
viewTitle.textContent = greeting();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}

render();
