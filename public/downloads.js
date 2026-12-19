// One place for every download URL. Exact file names must match
// electron-builder.yml artifactName, the release workflow matrix, and the README table.
export const REPO = 'https://github.com/purysho/Orbit';
export const RELEASES = `${REPO}/releases/latest`;
export const DOWNLOAD_ASSETS = {
  windows: `${RELEASES}/download/Orbit-Windows-x64-Setup.exe`,
  macArm: `${RELEASES}/download/Orbit-macOS-arm64.dmg`,
  macIntel: `${RELEASES}/download/Orbit-macOS-x64.dmg`,
  linuxAppImage: `${RELEASES}/download/Orbit-Linux-x64.AppImage`,
  linuxDeb: `${RELEASES}/download/Orbit-Linux-x64.deb`,
  checksums: `${RELEASES}/download/SHA256SUMS.txt`,
};
export const IS_DESKTOP_APP = typeof location !== 'undefined' && location.protocol === 'orbit:';
export const DOWNLOADS_READY = true;

export function detectPlatform() {
  const ua = (navigator.userAgent || '').toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac')) return 'mac';
  if (ua.includes('linux') || ua.includes('x11')) return 'linux';
  return 'unknown';
}
