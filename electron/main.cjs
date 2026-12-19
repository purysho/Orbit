const { app, BrowserWindow, protocol, net, shell, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_SCHEME = 'orbit';
const APP_HOST = 'app';
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(__dirname, '..', 'public', 'icons', 'icon-512.png');
const START_URL = `${APP_SCHEME}://${APP_HOST}/index.html`;
const IS_SMOKE_TEST = process.argv.includes('--smoke');

protocol.registerSchemesAsPrivileged([{
  scheme: APP_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
}]);

let mainWindow = null;
function notFound() { return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } }); }

function handleProtocolRequest(request) {
  let relative;
  try {
    const url = new URL(request.url);
    if (url.host !== APP_HOST) return notFound();
    relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  } catch { return notFound(); }
  if (!relative) relative = 'index.html';
  const target = path.resolve(DIST_DIR, relative);
  if (target !== DIST_DIR && !target.startsWith(DIST_DIR + path.sep)) return notFound();
  return net.fetch(pathToFileURL(target).toString());
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320, height: 880, minWidth: 960, minHeight: 640,
    show: false, title: 'Orbit', autoHideMenuBar: true, icon: ICON_PATH,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, webSecurity: true },
  });
  mainWindow.once('ready-to-show', () => { if (!IS_SMOKE_TEST) mainWindow?.show(); });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://github.com/purysho/Orbit')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${APP_SCHEME}://${APP_HOST}/`)) return;
    event.preventDefault();
    if (url.startsWith('https://github.com/purysho/Orbit')) void shell.openExternal(url);
  });

  if (IS_SMOKE_TEST) {
    mainWindow.webContents.once('did-finish-load', () => {
      mainWindow?.webContents.executeJavaScript(
        `new Promise((resolve) => {
          const started = Date.now();
          const check = () => {
            const root = document.querySelector('#root > *:not(.boot-fallback)');
            if (root || Date.now() - started > 8000) {
              resolve(JSON.stringify({ title: document.title, protocol: location.protocol, rendered: !!root, text: document.body.innerText.slice(0, 120) }));
            } else { setTimeout(check, 100); }
          };
          check();
        })`,
      ).then((result) => {
        console.log(`ORBIT_DESKTOP_SMOKE ${result}`);
        if (!JSON.parse(result).rendered) process.exitCode = 1;
      }).catch((error) => { console.error(`SMOKE_ERROR ${String(error)}`); process.exitCode = 1; })
        .finally(() => app.quit());
    });
    mainWindow.webContents.once('did-fail-load', (_e, code, desc) => {
      console.error(`SMOKE_ERROR did-fail-load ${code} ${desc}`); process.exitCode = 1; app.quit();
    });
  }
  mainWindow.on('closed', () => { mainWindow = null; });
  void mainWindow.loadURL(START_URL);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, handleProtocolRequest);
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
