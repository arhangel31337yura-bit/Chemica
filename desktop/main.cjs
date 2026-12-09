const { app, BrowserWindow } = require('electron');
const path = require('node:path');

const smokeTest = process.argv.includes('--smoke-test');
if (smokeTest) {
  app.setPath('userData', path.join(app.getPath('temp'), `chemica-smoke-${process.pid}`));
}

async function openLab() {
  const window = new BrowserWindow({
    title: 'Chemica',
    width: 1440,
    height: 900,
    minWidth: 700,
    minHeight: 560,
    backgroundColor: '#101718',
    autoHideMenuBar: true,
    show: !smokeTest,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  await window.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  if (smokeTest) {
    const ready = await window.webContents.executeJavaScript(`
      document.querySelector('#walk-scene canvas') !== null &&
        document.querySelector('header button, header nav') === null &&
        document.querySelector('#room-device').options.length === 18 &&
        (document.querySelector('#section-menu summary').click(),
         document.querySelector('#section-menu [data-tab=lab]').click(),
         document.querySelector('[data-device=decay]').click(),
         document.querySelector('#sample').options.length === 55)
    `);
    app.exit(ready ? 0 : 1);
  }
}

app.whenReady().then(openLab).catch(error => {
  console.error(error);
  app.exit(1);
});
app.on('window-all-closed', () => app.quit());
