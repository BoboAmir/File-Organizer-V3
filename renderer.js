let rootDir = null;

const chooseBtn = document.getElementById("chooseBtn");
const rootPill = document.getElementById("rootPill");
const dropzone = document.getElementById("dropzone");
const logEl = document.getElementById("log");

// File names go in as plain text, never as HTML: a file named like a piece of code would otherwise run in this window.
// detail is text, or a list of texts and elements.
function addLog({ ok, title, detail }) {
  const div = document.createElement("div");
  div.className = "entry";
  div.innerHTML = `
    <div class="top">
      <span class="badge ${ok ? "ok" : "err"}">${ok ? "OK" : "ERROR"}</span>
      <span style="font-size:11px;color:rgba(255,255,255,0.55)">${new Date().toLocaleTimeString()}</span>
    </div>
    <div class="name" style="font-weight:800;font-size:12px;margin-bottom:4px;color:rgba(255,255,255,0.92)"></div>
    <div class="msg"></div>
  `;
  div.querySelector(".name").textContent = title;
  div.querySelector(".msg").append(...[].concat(detail));
  logEl.prepend(div);
}

function bold(text) {
  const b = document.createElement("b");
  b.textContent = text;
  return b;
}

chooseBtn.addEventListener("click", async () => {
  const chosen = await window.api.chooseRootFolder();
  if (!chosen) return;
  rootDir = chosen;
  rootPill.textContent = `Library: ${rootDir}`;
  addLog({ ok: true, title: "Library set", detail: rootDir });
});

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("active");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("active");
});

dropzone.addEventListener("drop", async (e) => {
  e.preventDefault();
  dropzone.classList.remove("active");

  if (!rootDir) {
    addLog({ ok: false, title: "Library not set", detail: "Click “Choose Library Folder” first." });
    return;
  }

  const filePaths = [];
  for (const item of e.dataTransfer.files) {
    const filePath = window.api.pathForFile(item);
    if (filePath) filePaths.push(filePath);
  }

  if (!filePaths.length) {
    addLog({ ok: false, title: "No files detected", detail: "Try dropping actual files (not folders)." });
    return;
  }

  addLog({ ok: true, title: `Organizing ${filePaths.length} file(s)…`, detail: "Working…" });

  const results = await window.api.organizeFiles({ filePaths, rootDir });

  for (const r of results) {
    if (!r.ok) {
      addLog({ ok: false, title: "Failed", detail: [r.filePath, document.createElement("br"), r.error] });
    } else {
      addLog({
        ok: true,
        title: "Moved",
        detail: [`${r.originalName} → `, bold(r.categoryPath), "/", bold(r.finalName)]
      });
    }
  }
});
