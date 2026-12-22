const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 680,
    backgroundColor: "#0b1220",
    title: "Auto File Organizer",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // This window can move files, so it only ever shows renderer.html: no other page can open in it or from it.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event) => event.preventDefault());

  mainWindow.loadFile("renderer.html");
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ---------------- IPC (safe bridge) ----------------

ipcMain.handle("choose-root-folder", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Choose your Organized Library Folder",
    properties: ["openDirectory", "createDirectory"]
  });
  if (result.canceled || !result.filePaths?.[0]) return null;
  return result.filePaths[0];
});

ipcMain.handle("organize-files", async (_event, { filePaths, rootDir }) => {
  const organize = require("./organizer");

  // Ensure root exists
  fs.mkdirSync(rootDir, { recursive: true });

  const results = [];
  for (const fp of filePaths) {
    try {
      const res = await organize.organizeOne(fp, rootDir);
      results.push({ ok: true, ...res });
    } catch (e) {
      results.push({ ok: false, filePath: fp, error: e?.message || String(e) });
    }
  }
  return results;
});
