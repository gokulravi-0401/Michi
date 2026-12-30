const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let mainWindow = null;

async function createWindow() {
  process.env.MICHI_ELECTRON = '1';
  process.env.MICHI_DATA_DIR = path.join(app.getPath('userData'), 'data');
  process.env.MICHI_DIST_DIR = path.join(__dirname, '..', 'dist');

  const serverModuleUrl = pathToFileURL(path.join(__dirname, '..', 'dist-server', 'server.mjs')).href;
  const { startServer } = await import(serverModuleUrl);
  const port = await startServer(0);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 620,
    title: 'Michi',
    autoHideMenuBar: true,
    backgroundColor: '#020617',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
