const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const DEFAULT_CLOUD_URL = process.env.HAWZA_CLOUD_URL || '';

function resolveStartUrl() {
  if (DEFAULT_CLOUD_URL && /^https?:\/\//i.test(DEFAULT_CLOUD_URL)) {
    return DEFAULT_CLOUD_URL;
  }
  const configPath = path.join(__dirname, 'app-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (parsed && typeof parsed.cloudUrl === 'string' && /^https?:\/\//i.test(parsed.cloudUrl)) {
        return parsed.cloudUrl;
      }
    } catch {
      // Fallback to bundled dist
    }
  }
  return null;
}

function createMainWindow() {
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'الحوزة العلمية',
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  const cloudUrl = resolveStartUrl();
  const localIndex = path.join(__dirname, 'dist', 'index.html');

  if (cloudUrl) {
    win.loadURL(cloudUrl).catch(() => {
      if (fs.existsSync(localIndex)) {
        win.loadFile(localIndex);
      }
    });
  } else if (fs.existsSync(localIndex)) {
    win.loadFile(localIndex);
  } else {
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      '<html dir="rtl" lang="ar"><body style="font-family:sans-serif;padding:40px;text-align:center"><h2>الحوزة العلمية</h2><p>يرجى تشغيل npm run build قبل تغليف نسخة ويندوز.</p></body></html>'
    ));
  }
}

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
