const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const icon = (n) =>
  `<svg aria-hidden="true"><use href="/icons.svg#${n}"/></svg>`;
const btn = (n, t, a) =>
  `<button type="button" title="${t}" aria-label="${t}" data-action="${a}">${icon(n)}</button>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
document
  .querySelectorAll(".brand")
  .forEach((b) => (b.innerHTML = icon("notebook-pen") + "PiNotes"));
function applyTheme(theme) {
  const root = document.documentElement;
  const changed = root.dataset.theme !== theme;
  root.dataset.theme = theme;
  const next = theme === "dark" ? "Light" : "Dark";
  for (const button of document.querySelectorAll(".theme")) {
    button.title = "Switch to " + next.toLowerCase() + " mode";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = icon(theme === "dark" ? "sun" : "moon") + next + " mode";
  }
  if (changed && !$("#login").hidden) landscape();
}
for (const button of document.querySelectorAll(".theme")) {
  button.onclick = () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(themeKey, theme); } catch {}
    applyTheme(theme);
  };
}
applyTheme(preferredTheme());
systemTheme.addEventListener("change", () => applyTheme(preferredTheme()));
window.addEventListener("storage", (e) => {
  if (e.key === themeKey || e.key === null) applyTheme(preferredTheme());
});

function landscape() {
  const night = document.documentElement.dataset.theme === "dark";
  const c = $("canvas").getContext("2d");
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = c.createLinearGradient(0, 0, 0, 1100);
  sky.addColorStop(0, night ? "#0c2530" : "#c9d9ce");
  sky.addColorStop(0.63, night ? "#325363" : "#f9e9c9");
  sky.addColorStop(1, night ? "#91a6a5" : "#ffbf82");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1200, 1600);
  c.fillStyle = night ? "#f2f5de" : "#fff9dd";
  c.beginPath();
  c.arc(815, 770, 113, 0, 7);
  c.fill();
  c.strokeStyle = night ? "#b9d1cd" : "#365650";
  c.lineWidth = 3;
  for (let [x, y, s] of [
    [620, 673, 21],
    [560, 710, 14],
    [684, 640, 12],
  ]) {
    c.beginPath();
    c.moveTo(x - s, y - 7);
    c.quadraticCurveTo(x - 4, y - 5, x, y);
    c.quadraticCurveTo(x + 4, y - 10, x + s, y - 11);
    c.stroke();
  }
  const hills = night
    ? ["#5f7a85", "#4b6b79", "#385965", "#264951", "#1c3d43", "#102f35", "#092227"]
    : ["#ddac7c", "#bd9873", "#919379", "#608277", "#38685e", "#1d5048", "#103833"];
  hills.forEach((color, i) => {
    c.fillStyle = color;
    let drift = 0;
    for (let x = -100; x < 1300; x++) {
      drift = drift * 0.98 + (rand() - 0.5) * 5;
      let y =
        922 +
        i * 98 +
        90 * Math.sin(x * 0.004 + i * 2.2) +
        28 * Math.sin(x * 0.009 + i) +
        drift;
      c.fillRect(x, y, 2, 900);
      if (i < 3 || rand() > 0.22) continue;
      let h = (rand() ** 3 + 0.15) * [0, 0, 0, 33, 72, 140, 310][i];
      c.beginPath();
      c.moveTo(x, y - h);
      for (let k = 1; k <= 14; k++) {
        let w = h * k * 0.009;
        c.lineTo(x - w, y - h + (k * h) / 13);
        c.lineTo(x - w * 0.42, y - h + ((k - 0.75) * h) / 13);
      }
      for (let k = 14; k >= 1; k--) {
        let w = h * k * 0.009;
        c.lineTo(x + w, y - h + (k * h) / 13);
        c.lineTo(x + w * 0.42, y - h + ((k - 0.75) * h) / 13);
      }
      c.fill();
    }
  });
  const pixels = c.getImageData(0, 0, 1200, 1600);
  for (let i = 0; i < pixels.data.length; i += 4) {
    let v = (rand() - 0.5) * 19;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += v;
  }
  c.putImageData(pixels, 0, 0);
}
async function api(path, body, method = body ? "POST" : "GET") {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-PiNotes": "1" },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      {
        401: "Please sign in again.",
        409: "Already exists.",
        429: "Too many attempts. Try again in a minute.",
        413: "Workspace exceeds 10 MB.",
      }[r.status] || "Request failed. Check your input or connection.",
    );
  return r.json();
}
$("#show").innerHTML = icon("eye");
$("#show").onclick = () => {
  const p = $("#signin input[name=password]"),
    visible = p.type === "text";
  p.type = visible ? "password" : "text";
  $("#show").innerHTML = icon(visible ? "eye" : "eye-off");
  $("#show").ariaLabel = visible ? "Show password" : "Hide password";
};
$("#signin").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("login", Object.fromEntries(new FormData(e.target)));
    location.reload();
  } catch (err) {
    $("output").textContent = err.message.includes("sign in")
      ? "Incorrect username or password."
      : err.message;
  }
};
const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const date = (p, full = false) =>
  new Date(p.time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(full ? { year: "numeric" } : {}),
  });
let user,
  data,
  page,
  editor,
  view = "all",
  dirty = false,
  saving = false,
  timer,
  conflict = false;
function initial() {
  return {
    books: [
      {
        id: "personal",
        name: "Personal",
        sections: [
          { id: "general", name: "General" },
          { id: "ideas", name: "Ideas" },
        ],
      },
    ],
    pages: [
      {
        id: uid(),
        title: "Welcome to PiNotes",
        section: "general",
        tags: ["Getting started"],
        time: Date.now(),
        ops: [
          {
            insert:
              "This is your private notebook. Edit this page or start a new one. Your changes save automatically.\n\n",
          },
          { insert: "Make it yours" },
          { insert: "\n", attributes: { header: 2 } },
          ...[
            "Create a notebook for a project",
            "Add sections to organize your pages",
            "Star a page to keep it close",
          ].flatMap((insert) => [
            { insert },
            { insert: "\n", attributes: { list: "unchecked" } },
          ]),
          { insert: "\nTip: ", attributes: { bold: true } },
          {
            insert:
              "Press Ctrl or ⌘ + K to search titles, tags and page contents.\n",
          },
        ],
      },
    ],
  };
}
function change() {
  dirty = true;
  if (conflict) return;
  $("#saved").textContent = "Saving…";
  clearTimeout(timer);
  timer = setTimeout(save, 350);
}
async function save() {
  if (!dirty || saving || conflict) return;
  dirty = false;
  saving = true;
  try {
    user.revision = (
      await api(
        "workspace",
        { name: user.name, workspace: data, revision: user.revision },
        "PUT",
      )
    ).revision;
    $("#saved").innerHTML = icon("cloud-check") + "Saved";
  } catch (e) {
    dirty = true;
    conflict = e.message === "Already exists.";
    $("#saved").innerHTML =
      btn("download", "Download unsaved workspace", "backup") +
      (conflict
        ? "Changed elsewhere. Reload."
        : esc(e.message) + btn("refresh-cw", "Retry", "retry"));
    return;
  } finally {
    saving = false;
  }
  if (dirty) await save();
}
window.onbeforeunload = (e) => {
  if (dirty || saving) {
    e.preventDefault();
    e.returnValue = true;
  }
};
let checking = false, composing = false;
function canSync() {
  return !dirty && !saving && !conflict && !composing && !$("dialog").open;
}
async function sync() {
  if (checking || !canSync()) return;
  checking = true;
  const revision = user.revision;
  try {
    const response = await fetch("/api/workspace?since=" + revision, {
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401) {
      if (canSync()) location.reload();
      return;
    }
    if (!response.ok) throw Error("Sync failed");
    const latest = await response.json();
    // Edits or a save may have started while the request was in flight.
    if (!canSync() || revision !== user.revision) return;
    if (latest.name !== user.name) return location.reload();
    if (latest.revision !== revision && latest.workspace) {
      data = latest.workspace;
      if (!views[view] && !section(view)) view = "all";
      const visible = filtered();
      const current = visible.find(p => p.id === page?.id);
      if (current) {
        const previous = page;
        page = current;
        list();
        meta();
        if (previous.title !== page.title) $("#title").value = page.title;
        if (JSON.stringify(previous.ops) !== JSON.stringify(page.ops)) {
          const scroll = $("article").scrollTop;
          const range = editor.getSelection();
          editor.setContents(page.ops, "silent");
          editor.history.clear();
          if (range) editor.setSelection(range.index, range.length, "silent");
          $("article").scrollTop = scroll;
        }
      } else {
        openPage(visible[0]);
      }
      user.revision = latest.revision;
    }
    $("#saved").innerHTML = icon("cloud-check") + "Saved";
  } catch {
    if (canSync()) $("#saved").textContent = "Sync paused · Retrying";
  } finally {
    checking = false;
  }
}
const sections = () => data.books.flatMap((b) => b.sections);
const book = (id) =>
  data.books.find((b) => b.sections.some((s) => s.id === id));
const section = (id) => sections().find((s) => s.id === id);
const path = (id) => book(id).name + " / " + section(id).name;
const plain = (p) =>
  p.ops
    .map((o) => o.insert)
    .join("")
    .trim();
const views = {
  all: ["files", "All pages"],
  star: ["star", "Favorites"],
  trash: ["trash-2", "Trash"],
};
function filtered() {
  const q = $("#search").value.trim().toLowerCase();
  return data.pages
    .filter((p) =>
      q
        ? !p.deleted &&
          [p.title, ...p.tags, plain(p)].join(" ").toLowerCase().includes(q)
        : view === "trash"
          ? p.deleted
          : !p.deleted &&
            (view === "all" ||
              view === p.section ||
              (view === "star" && p.star)),
    )
    .sort((a, b) => b.time - a.time);
}
function list() {
  const q = $("#search").value.trim();
  const row = (id, n, t) =>
    `<button data-view="${id}" class="${!q && view === id ? "active" : ""}">${icon(n)}${esc(t)}</button>`;
  $("nav").innerHTML =
    Object.entries(views)
      .map(([id, [n, t]]) => row(id, n, t))
      .join("") +
    '<div class="caption">Notebooks' +
    btn("plus", "New notebook", "book") +
    "</div>" +
    data.books
      .map(
        (b) =>
          `<div class="book">${icon("book-open")}<strong>${esc(b.name)}</strong>${btn("plus", "New section", "section-" + b.id)}</div>` +
          b.sections.map((s) => row(s.id, "bookmark", s.name)).join(""),
      )
      .join("");
  const [symbol, heading] = q
    ? ["search", "Search results"]
    : views[view] || ["bookmark", section(view).name];
  $("#list h2").innerHTML = icon(symbol) + esc(heading);
  $("#cards").innerHTML =
    filtered()
      .map(
        (p) =>
          `<button data-page="${p.id}" class="card ${p.star ? "starred" : ""} ${p === page ? "selected" : ""}"><strong>${icon(p.star ? "star" : p.deleted ? "trash-2" : "file-text")}${esc(p.title || "Untitled")}</strong><span>${esc(plain(p).slice(0, 130) || "Empty page")}</span><small>${date(p)} · ${esc(section(p.section).name)}</small></button>`,
      )
      .join("") || "<p>No pages found</p>";
}
function meta() {
  $("#actions").innerHTML = page.deleted
    ? btn("undo-2", "Restore page", "restore") +
      btn("trash-2", "Delete forever", "purge")
    : btn("star", page.star ? "Remove favorite" : "Add favorite", "star") +
      btn("download", "Export text", "export") +
      btn("trash-2", "Move to trash", "trash");
  $("#actions").className = page.star ? "favorite" : "";
  $("#meta").innerHTML =
    icon("calendar-days") +
    date(page, true) +
    page.tags
      .map(
        (t, i) =>
          `<button class="tag" data-remove="${i}" title="Remove tag">${esc(t)} ${icon("x")}</button>`,
      )
      .join("") +
    (page.deleted
      ? ""
      : btn("tag", "Add tag", "tag") +
        '<button data-action="tag">Add tag</button>');
  $("#move").innerHTML =
    icon("book-open") + esc(path(page.section)) + icon("chevron-down");
  $("#move").disabled = page.deleted;
}
function openPage(p) {
  page = p;
  list();
  $("#paper").hidden = $("#move").hidden = !p;
  $("#empty").hidden = !!p;
  if (!p) {
    $("#actions").innerHTML = "";
    $("#empty").innerHTML =
      icon("notebook") +
      '<h2>No page selected</h2><button class="primary" data-action="new">' +
      icon("plus") + "New page</button>";
    return;
  }
  meta();
  $("#title").value = p.title;
  $("#title").disabled = p.deleted || false;
  editor.setContents(p.ops, "silent");
  editor.history.clear();
  editor.enable(!p.deleted);
  $("article").scrollTop = 0;
}
function select(id, p) {
  view = id;
  $("#search").value = "";
  $("#desk").classList.remove("menu");
  openPage(p || filtered()[0]);
}
function modal(title, html, submit, run) {
  const f = $("#modal");
  f.innerHTML =
    "<header><h2>" +
    title +
    "</h2>" +
    btn("x", "Close", "close") +
    "</header>" +
    html +
    '<output></output><button class="primary">' +
    submit +
    "</button>";
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await run(Object.fromEntries(new FormData(f)));
      $("dialog").close();
    } catch (err) {
      $("#modal output").textContent = err.message;
    }
  };
  $("dialog").showModal();
  f.querySelector("input,select")?.focus();
}
const choices = (current) =>
  '<label>Section<select name="section">' +
  sections()
    .map(
      (s) =>
        `<option value="${s.id}" ${s.id === current ? "selected" : ""}>${esc(path(s.id))}</option>`,
    )
    .join("") +
  "</select></label>";
function download(name, content) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function edit() {
  page.time = Date.now();
  change();
  list();
}
function newPage() {
  const p = {
    id: uid(),
    title: "",
    ops: [],
    section: section(view)?.id || page?.section || sections()[0].id,
    tags: [],
    time: Date.now(),
  };
  data.pages.unshift(p);
  select(section(view) ? view : "all", p);
  change();
  $("#desk").classList.add("reading");
  $("#title").focus();
}
async function action(a) {
  if (a === "new") newPage();
  if (a === "close") $("dialog").close();
  if (a === "retry") save();
  if (a === "backup") download("pinotes.json", JSON.stringify(data));
  if (a === "logout") {
    await save();
    if (dirty || saving) return alert("Finish saving before signing out.");
    await api("logout", {});
    location.reload();
  }
  if (a === "users") {
    const users = await api("users");
    modal(
      "Manage accounts",
      '<div class="users">' +
        users
          .map(
            (u) =>
              "<div>" +
              icon("user-round") +
              esc(u.name) +
              "<small>" +
              (u.admin ? "Admin" : "Member") +
              "</small></div>",
          )
          .join("") +
        '</div><label>New username<input required name="name" pattern="[A-Za-z0-9_.\\-]{3,32}" title="3–32 letters, digits, underscores, dots or hyphens" autocomplete="off"></label><label>Password<input type="password" name="password" minlength="8" maxlength="256" required placeholder="At least 8 characters" autocomplete="new-password"></label>',
      "Create account",
      async (values) => {
        await api("users", values);
        setTimeout(() => action("users"), 0);
      },
    );
  }
  if (a === "book" || a.startsWith("section-") || a === "tag") {
    modal(
      a === "tag" ? "Add tag" : a === "book" ? "New notebook" : "New section",
      '<label>Name<input required name="name" maxlength="48"></label>',
      a === "tag" ? "Add tag" : "Create",
      ({ name }) => {
        name = name.trim();
        if (!name) throw Error("Enter a name.");
        if (a === "tag") {
          if (!page.tags.includes(name)) page.tags.push(name);
          edit();
          meta();
          return;
        }
        const s = { id: uid(), name: a === "book" ? "General" : name };
        if (a === "book") data.books.push({ name, id: uid(), sections: [s] });
        else data.books.find((b) => b.id === a.slice(8)).sections.push(s);
        select(s.id);
        change();
      },
    );
  }
  if (a === "move")
    modal("Move page", choices(page.section), "Move", (v) => {
      page.section = v.section;
      select(v.section, page);
      edit();
    });
  if (a === "star") {
    page.star = !page.star;
    meta();
    change();
    list();
    if (view === "star" && !page.star) openPage(filtered()[0]);
  }
  if (a === "export")
    download(
      (page.title || "Untitled") + ".txt",
      page.title + "\n\n" + plain(page),
    );
  if (a === "trash" || a === "restore") {
    page.deleted = a === "trash";
    change();
    openPage(filtered()[0]);
  }
  if (a === "purge")
    modal("Delete forever?", "This page cannot be recovered.", "Delete", () => {
      data.pages = data.pages.filter((p) => p !== page);
      change();
      openPage(filtered()[0]);
    });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.action) action(d.action).catch((err) => alert(err.message));
  if (d.view) {
    select(d.view);
    $("#desk").classList.remove("reading");
  }
  if (d.page) {
    openPage(data.pages.find((p) => p.id === d.page));
    $("#desk").classList.add("reading");
  }
  if (d.remove !== undefined && !page.deleted) {
    page.tags.splice(+d.remove, 1);
    edit();
    meta();
  }
});
async function init() {
  try {
    user = await api("workspace");
  } catch (e) {
    $("#login").hidden = false;
    landscape();
    return;
  }
  data = user.workspace || initial();
  $("#desk").hidden = false;
  $("#account").innerHTML =
    (user.admin
      ? '<button data-action="users">' +
        icon("users") +
        "Manage accounts</button>"
      : "") +
    "<div><b>" +
    esc(user.name.slice(0, 2).toUpperCase()) +
    "</b>" +
    esc(user.name) +
    btn("log-out", "Sign out", "logout") +
    "</div>";
  editor = new Quill("#editor", {
    theme: "snow",
    modules: { toolbar: "#toolbar", history: { userOnly: true } },
    formats: [
      "header",
      "bold",
      "italic",
      "underline",
      "strike",
      "list",
      "blockquote",
      "code-block",
      "link",
    ],
    placeholder: "Start writing…",
  });
  editor.on("text-change", () => {
    if (page && !page.deleted) {
      page.ops = editor.getContents().ops;
      edit();
    }
  });
  $("#title").oninput = (e) => {
    page.title = e.target.value;
    edit();
  };
  $("#title").onkeydown = (e) => {
    if (e.key === "Enter") editor.focus();
  };
  $("#move").onclick = () => action("move");
  $("#new").onclick = $("#add").onclick = newPage;
  $("#search").oninput = () => openPage(filtered()[0]);
  $("#menu").onclick = () => $("#desk").classList.toggle("menu");
  $("#back").onclick = () => $("#desk").classList.remove("reading");
  document.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "k" && !$("dialog").open) {
      e.preventDefault();
      $("#desk").classList.remove("reading", "menu");
      $("#search").focus();
    }
  };
  select("all");
  if (!user.workspace) change();
  document.addEventListener("compositionstart", () => composing = true);
  document.addEventListener("compositionend", () => composing = false);
  document.onvisibilitychange = () => document.hidden ? save() : sync();
  window.addEventListener("focus", sync);
  window.addEventListener("online", () => dirty ? save() : sync());
  setInterval(sync, 2000);
}
init();
