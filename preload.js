const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  chooseRootFolder: () => ipcRenderer.invoke("choose-root-folder"),
  organizeFiles: (payload) => ipcRenderer.invoke("organize-files", payload)
});
