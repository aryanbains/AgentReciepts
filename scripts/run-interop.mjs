import { spawnSync } from "node:child_process";

const args = ["--filter", "@agent-receipts/server", "test:interop"];
const pythonCandidates =
  process.platform === "win32"
    ? [["py", ["-3.14"]], ["py", ["-3"]], ["python", []]]
    : [["python3", []], ["python", []]];
let pythonExecutable;
for (const [command, prefix] of pythonCandidates) {
  const result = spawnSync(
    command,
    [...prefix, "-c", "import sys; print(sys.executable)"],
    { encoding: "utf8", windowsHide: true },
  );
  if (result.status === 0 && result.stdout.trim()) {
    pythonExecutable = result.stdout.trim();
    break;
  }
}
if (!pythonExecutable) {
  console.error("No usable Python 3 interpreter was found.");
  process.exit(1);
}
const env = {
  ...process.env,
  RUN_PYTHON_INTEROP: "1",
  PYTHON_EXECUTABLE: pythonExecutable,
};
const result =
  process.platform === "win32"
    ? spawnSync("cmd.exe", ["/d", "/s", "/c", "pnpm", ...args], {
        stdio: "inherit",
        windowsHide: true,
        env,
      })
    : spawnSync("pnpm", args, {
        stdio: "inherit",
        env,
      });
if (result.error) console.error(result.error);
process.exit(result.status ?? 1);
