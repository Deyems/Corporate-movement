// Local dev loop: recompile on change (tsc --watch) and restart the server (node --watch).
import { spawn } from "node:child_process";

const run = (cmd, args) => spawn(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
const children = [
  run("tsc", ["-p", "tsconfig.build.json", "--watch", "--preserveWatchOutput"]),
  run(process.execPath, ["--watch-path=dist", "--enable-source-maps", "dist/main.js"]),
];
const stop = () => children.forEach((c) => c.kill("SIGTERM"));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
