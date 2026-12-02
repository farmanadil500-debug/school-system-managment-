import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

/**
 * Check whether a local TCP port is already accepting connections.
 */
function isPortOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function main() {
  const children = [];
  const backendRunning = await isPortOpen(5000);

  if (backendRunning) {
    console.log("[dev] Backend already running on http://localhost:5000");
  } else {
    const backend = spawn(process.execPath, [path.resolve(rootDir, "server/server.js")], {
      cwd: path.resolve(rootDir, "server"),
      stdio: "inherit",
    });
    children.push(backend);
    backend.on("exit", (code) => {
      if (code !== null && code !== 0) {
        console.error(`[dev] Backend exited with code ${code}`);
        shutdown(code);
      }
    });
  }

  const viteBin = path.resolve(rootDir, "node_modules/vite/bin/vite.js");
  const frontend = spawn(process.execPath, [viteBin, "--host", "0.0.0.0", "--port", "5173"], {
    cwd: rootDir,
    stdio: "inherit",
  });
  children.push(frontend);

  let exiting = false;
  function shutdown(code = 0) {
    if (exiting) return;
    exiting = true;
    for (const child of children) {
      if (!child.killed) {
        child.kill();
      }
    }
    process.exit(code);
  }

  frontend.on("exit", (code) => {
    shutdown(code ?? 0);
  });

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
}

main();
