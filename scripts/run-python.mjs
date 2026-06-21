import { spawnSync } from "node:child_process";

const candidates =
  process.platform === "win32"
    ? [["py", ["-3.14"]], ["py", ["-3"]], ["python", []]]
    : [["python3", []], ["python", []]];

for (const [command, prefix] of candidates) {
  const probe = spawnSync(command, [...prefix, "--version"], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (probe.status !== 0) continue;
  const result = spawnSync(command, [...prefix, ...process.argv.slice(2)], {
    stdio: "inherit",
    windowsHide: true,
  });
  process.exit(result.status ?? 1);
}

console.error("No usable Python 3 interpreter was found.");
process.exit(1);
