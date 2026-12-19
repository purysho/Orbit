const { execFileSync } = require('node:child_process');
const path = require('node:path');

// Ad-hoc sign each macOS bundle (separate arm64/x64 builds; no universal merge).
exports.default = async function afterPack(context) {
  if (process.platform !== 'darwin') return;
  if (context.electronPlatformName !== 'darwin') return;
  if (process.env.CSC_LINK || process.env.CSC_NAME) return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
