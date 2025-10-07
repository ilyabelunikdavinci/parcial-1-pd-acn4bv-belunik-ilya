// Tareas del día
"use strict";

const LS_KEY = "tasks_v1";

/** Clase de problemas */
class Task {
  constructor({
    id = crypto.randomUUID(),
    title,
    done = false,
    priority = "medium",
    due = null,
    createdAt = Date.now(),
  }) {
    this.id = id;
    this.title = title;
    this.done = !!done;
    this.priority = priority; // low | medium | high
    this.due = due; // yyyy-mm-dd | null
    this.createdAt = createdAt; // ts
  }
  toggleDone() {
    this.done = !this.done;
  }
  rename(newTitle) {
    this.title = newTitle;
  }
}

// === Modelo ===
/** @type {Task[]} */
let tasks = load();

// === DOM ===
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const form = $("#add-form");
const titleInput = $("#title");
const prioritySelect = $("#priority");
const dueInput = $("#due");
const list = $("#list");
const stats = $("#stats");
const search = $("#search");
const sortSel = $("#sort");
const filters = $$(".filter");

const clearDoneBtn = $("#clear-done");
const seedBtn = $("#seed-demo");
const exportBtn = $("#export-json");
const importBtn = $("#import-json");
const importFile = $("#import-file");

// === Render ===
function render() {
  // filtración
  const query = search.value.trim().toLowerCase();
  const activeFilter = $(".filter.active").dataset.filter;

  let view = tasks.filter((t) => t.title.toLowerCase().includes(query));

  if (activeFilter === "active") view = view.filter((t) => !t.done);
  else if (activeFilter === "done") view = view.filter((t) => t.done);

  // clasificación
  const mode = sortSel.value;
  view.sort((a, b) => {
    if (mode === "created") return a.createdAt - b.createdAt;
    if (mode === "title") return a.title.localeCompare(b.title);
    if (mode === "priority") {
      const order = { high: 0, medium: 1, low: 2 };
      return order[a.priority] - order[b.priority];
    }
    if (mode === "due") {
      const da = a.due || "9999-12-31";
      const db = b.due || "9999-12-31";
      return da.localeCompare(db);
    }
    return 0;
  });

  // representación de lista
  list.innerHTML = "";
  for (const t of view) {
    const li = drawItem(t);
    list.appendChild(li);
  }

  // estadística
  const total = tasks.length;
  const done = tasks.reduce((acc, t) => acc + (t.done ? 1 : 0), 0);
  const active = total - done;
  stats.textContent = `Total: ${total} • Activo: ${active} • Terminado: ${done}`;

  // guardar
  save();
}

function drawItem(task) {
  const tpl = $("#item-tpl");
  const node = tpl.content.firstElementChild.cloneNode(true);
  if (task.done) node.classList.add("done");
  node.dataset.id = task.id;

  const cb = $(".toggle", node);
  cb.checked = task.done;

  const ttl = $(".title", node);
  ttl.textContent = task.title;

  const badges = $(".badges", node);
  const bPriority = document.createElement("span");
  bPriority.className = `badge ${task.priority}`;
  bPriority.textContent =
    task.priority === "high"
      ? "Alta"
      : task.priority === "low"
      ? "Baja"
      : "Media";
  badges.appendChild(bPriority);

  if (task.due) {
    const bDue = document.createElement("span");
    bDue.className = "badge";
    bDue.textContent = "Fecha: " + formatDate(task.due);
    badges.appendChild(bDue);
  }

  const meta = $(".meta", node);
  meta.textContent = "Creado: " + new Date(task.createdAt).toLocaleString();

  // acciones
  $(".remove", node).addEventListener("click", () => {
    tasks = tasks.filter((x) => x.id !== task.id);
    render();
  });

  $(".rename", node).addEventListener("click", () => {
    const nt = prompt("Nuevo nombre de tarea", task.title);
    if (nt && nt.trim()) {
      task.rename(nt.trim());
      render();
    }
  });

  cb.addEventListener("change", () => {
    task.toggleDone();
    render();
  });

  return node;
}

// === Almacenamiento ===
function save() {
  localStorage.setItem(LS_KEY, JSON.stringify(tasks));
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(LS_KEY));
    if (!Array.isArray(data)) return [];
    // restaurar como instancias Task
    return data.map((o) => new Task(o));
  } catch {
    return [];
  }
}

// === Servicios ===
function formatDate(iso) {
  try {
    const [y, m, d] = iso.split("-").map(Number);
    return `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.${y}`;
  } catch {
    return iso;
  }
}

// === Eventos ===
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  if (!title) return;
  const priority = prioritySelect.value;
  const due = dueInput.value || null;

  // Un ejemplo de uso de operadores condicionales
  if (title.length < 2) {
    alert("El título es demasiado corto.");
    return;
  }

  const task = new Task({ title, priority, due });
  tasks.push(task);

  // Limpieza del molde
  titleInput.value = "";
  dueInput.value = "";
  prioritySelect.value = "medium";

  render();
});

search.addEventListener("input", render);
sortSel.addEventListener("change", render);

for (const btn of filters) {
  btn.addEventListener("click", () => {
    for (const b of filters) b.classList.toggle("active", b === btn);
    render();
  });
}

clearDoneBtn.addEventListener("click", () => {
  if (
    tasks.some((t) => t.done) &&
    confirm("Eliminar todas las tareas completadas?")
  ) {
    tasks = tasks.filter((t) => !t.done);
    render();
  }
});

seedBtn.addEventListener("click", () => {
  if (!confirm("Descargar tareas de demostración?")) return;
  const demo = [
    new Task({ title: "Comprar café", priority: "low", due: todayPlus(0) }),
    new Task({
      title: "Llamada con el equipo",
      priority: "high",
      due: todayPlus(0),
    }),
    new Task({
      title: "Hacer una revisión del código",
      priority: "medium",
      due: todayPlus(1),
    }),
    new Task({ title: "Carrera de 5 km", priority: "low" }),
  ];
  tasks.push(...demo);
  render();
});

function todayPlus(days) {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

// Exportación / Importación
exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tasks-export.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener("click", () => importFile.click());
importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  if (!file) return;
  const text = await file.text();
  try {
    const arr = JSON.parse(text);
    if (!Array.isArray(arr)) throw new Error("Formato inválido");
    // reescribir (puedes combinarlos, a tu discreción)
    tasks = arr.map((o) => new Task(o));
    render();
  } catch (e) {
    alert("Error al importar: " + e.message);
  } finally {
    importFile.value = "";
  }
});

// Primer render
render();
