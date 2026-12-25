const STORAGE_KEY = "daymark-tasks-v1";
const THEME_KEY = "daymark-theme-v1";

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const dateInput = document.querySelector("#dateInput");
const timeInput = document.querySelector("#timeInput");
const durationInput = document.querySelector("#durationInput");
const priorityInput = document.querySelector("#priorityInput");
const taskList = document.querySelector("#taskList");
const viewTitle = document.querySelector("#viewTitle");
const daySubtitle = document.querySelector("#daySubtitle");
const dateLabel = document.querySelector("#dateLabel");
const progressRing = document.querySelector("#progressRing");
const progressPercent = document.querySelector("#progressPercent");
const taskCount = document.querySelector("#taskCount");
const timePlanned = document.querySelector("#timePlanned");
const tasksDone = document.querySelector("#tasksDone");
const listHeading = document.querySelector("#listHeading");
const listCount = document.querySelector("#listCount");
const dailyNote = document.querySelector("#dailyNote");
const noteStatus = document.querySelector("#noteStatus");
const timerDisplay = document.querySelector("#timer");
const timerToggle = document.querySelector("#timerToggle");
const resetTimer = document.querySelector("#resetTimer");
const focusTask = document.querySelector("#focusTask");
const toast = document.querySelector("#toast");

const today = localDate();
let tasks = loadTasks();
let currentView = "today";
let focusTaskId = null;
let secondsLeft = 25 * 60;
let focusDurationSeconds = 25 * 60;
let timerInterval = null;

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.map((task) => ({
      ...task,
      scheduledDate: task.scheduledDate || task.createdAt || today,
      duration: Number(task.duration) || 25,
      priority: ["low", "medium", "high"].includes(task.priority) ? task.priority : "medium",
    }));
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

function displayDate(date) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function render() {
  const todaysTasks = tasks.filter((task) => task.scheduledDate === today);
  const completedToday = todaysTasks.filter((task) => task.completed).length;
  const percent = todaysTasks.length ? Math.round((completedToday / todaysTasks.length) * 100) : 0;
  const visibleTasks = tasks
    .filter((task) => {
      if (currentView === "completed") return task.completed;
      if (currentView === "upcoming") return !task.completed && task.scheduledDate !== today;
      return task.scheduledDate === today;
    })
    .sort((a, b) => {
      const dateOrder = (a.scheduledDate || "").localeCompare(b.scheduledDate || "");
      return dateOrder || (a.time || "99:99").localeCompare(b.time || "99:99");
    });

  progressPercent.textContent = `${percent}%`;
  progressRing.style.setProperty("--progress", `${percent * 3.6}deg`);
  taskCount.textContent = todaysTasks.length;
  tasksDone.textContent = completedToday;
  const plannedMinutes = todaysTasks.reduce((total, task) => total + task.duration, 0);
  timePlanned.textContent = plannedMinutes >= 60
    ? `${Math.floor(plannedMinutes / 60)}h${plannedMinutes % 60 ? ` ${plannedMinutes % 60}m` : ""}`
    : `${plannedMinutes}m`;

  listHeading.textContent = currentView === "upcoming" ? "Coming up" : currentView === "completed" ? "Things you’ve finished" : "Make today count";
  listCount.textContent = visibleTasks.length ? `${visibleTasks.length} ${visibleTasks.length === 1 ? "task" : "tasks"}` : "";
  daySubtitle.textContent = currentView === "today"
    ? "A little intention goes a long way."
    : currentView === "upcoming" ? "Your next steps, whenever they’re due." : "Every small win adds up.";

  if (!visibleTasks.length) {
    const emptyMessage = currentView === "completed"
      ? "Finished tasks will show up here."
      : currentView === "upcoming" ? "Nothing on the horizon yet. Schedule a task for another day."
        : "Your day is clear. Add a task to make a plan.";
    taskList.innerHTML = `<div class="empty-state"><span class="empty-mark">✳</span><p>${emptyMessage}</p></div>`;
    return;
  }

  taskList.innerHTML = visibleTasks.map((task) => `
    <article class="task ${task.completed ? "completed" : ""}" data-id="${escapeHtml(task.id)}">
      <button class="check" type="button" data-action="toggle" aria-label="${task.completed ? "Mark incomplete" : "Mark complete"}">${task.completed ? "✓" : ""}</button>
      <div class="task-details">
        <span class="task-name">${escapeHtml(task.name)}</span>
        <span class="task-meta">${task.scheduledDate !== today ? `<span>${displayDate(task.scheduledDate)}</span>` : ""}${task.time ? `<span>${escapeHtml(task.time)}</span>` : ""}<span>${task.duration} min</span></span>
      </div>
      <span class="priority-label"><span class="priority ${task.priority}"></span>${task.priority}</span>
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
    duration: Number(durationInput.value),
    scheduledDate: dateInput.value || today,
    time: timeInput.value,
    completed: false,
    createdAt: today,
  });
  taskInput.value = "";
  timeInput.value = "";
  dateInput.value = today;
  saveTasks();
  render();
  showToast("Added to your plan");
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
    showToast(task.completed ? "Nice work!" : "Moved back to your plan");
  } else if (button.dataset.action === "delete") {
    tasks = tasks.filter((item) => item.id !== taskId);
    if (focusTaskId === taskId) resetFocus();
    saveTasks();
    render();
    showToast("Task deleted");
  } else if (button.dataset.action === "focus") {
    focusTaskId = taskId;
    focusTask.textContent = task.name;
    focusDurationSeconds = task.duration * 60;
    resetTimerState();
    showToast("Focus task selected");
  }
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    currentView = button.dataset.view;
    viewTitle.textContent = currentView === "completed" ? "Completed" : currentView === "upcoming" ? "Upcoming" : greeting();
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
  secondsLeft = focusDurationSeconds;
  updateTimer();
  timerToggle.textContent = "Start focus";
}

function resetFocus() {
  focusTaskId = null;
  focusTask.textContent = "Choose a task to begin";
  focusDurationSeconds = 25 * 60;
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

dailyNote.value = localStorage.getItem(`daymark-note-${today}`) || "";
dailyNote.addEventListener("input", () => {
  localStorage.setItem(`daymark-note-${today}`, dailyNote.value);
  noteStatus.textContent = "Saved";
  window.clearTimeout(dailyNote.saveTimeout);
  dailyNote.saveTimeout = window.setTimeout(() => {
    noteStatus.textContent = "Saved only on this device";
  }, 1200);
});

const savedTheme = localStorage.getItem(THEME_KEY) || "warm";
applyTheme(savedTheme);
document.querySelectorAll(".theme-dot").forEach((button) => {
  button.classList.toggle("active", button.dataset.theme === savedTheme);
});

dateLabel.textContent = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
}).format(new Date());
viewTitle.textContent = greeting();
dateInput.value = today;

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}

render();
