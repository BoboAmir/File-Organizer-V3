const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("api", {
  // Where a dropped file is on disk (newer Electron versions no longer put this on the file itself)
  pathForFile: (file) => webUtils.getPathForFile(file),
  chooseRootFolder: () => ipcRenderer.invoke("choose-root-folder"),
  organizeFiles: (payload) => ipcRenderer.invoke("organize-files", payload)
});
