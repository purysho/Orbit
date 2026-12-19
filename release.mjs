// Local-only helper: print the exact commands to create the repo and publish v1.0.0.
// This workspace has no GitHub credentials, so publishing is an owner step (see HANDOFF.md).
console.log(`
# 1) Create the public repo and push (from this project folder, with gh installed):
gh repo create purysho/Orbit --public --source . --push

# 2) In the repo: Settings → Pages → Source: GitHub Actions
#    (pushing main then deploys https://purysho.github.io/Orbit/)

# 3) Publish the first release — builds all 5 installers, smoke-tests them,
#    verifies SHA-256 checksums, and attaches them to Release v1.0.0:
git tag v1.0.0 && git push origin v1.0.0

# 4) Verify every advertised download URL:
for f in Orbit-Windows-x64-Setup.exe Orbit-macOS-arm64.dmg Orbit-macOS-x64.dmg Orbit-Linux-x64.AppImage Orbit-Linux-x64.deb SHA256SUMS.txt; do
  curl -sI -L -o /dev/null -w "$f -> %{http_code}\\n" "https://github.com/purysho/Orbit/releases/latest/download/$f"
done
`);
