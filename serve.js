const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const os = require("os");

const root = __dirname;
const preferredPort = Number(process.env.PORT || 4173);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

function send(response, status, body, type = "text/plain; charset=utf-8") {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(body);
}

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch (error) {
    send(response, 400, "Bad request");
    return;
  }
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(root, relative);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    send(response, 403, "Forbidden");
    return;
  }
  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      send(response, 404, "Not found");
      return;
    }
    const extension = path.extname(filePath).toLowerCase();
    const contentType = mime[extension] || "application/octet-stream";
    const range = request.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        send(response, 416, "Invalid range");
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) {
        response.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
        response.end();
        return;
      }
      response.writeHead(206, {
        "Content-Type": contentType,
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      fs.createReadStream(filePath, { start, end }).pipe(response);
      return;
    }
    response.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(filePath).pipe(response);
  });
});

function listen(port) {
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && port < preferredPort + 20) {
      listen(port + 1);
      return;
    }
    console.error(error);
    process.exitCode = 1;
  });
  server.listen(port, "0.0.0.0", () => {
    const localUrl = `http://127.0.0.1:${port}/`;
    const allInterfaces = Object.entries(os.networkInterfaces())
      .flatMap(([name, entries]) => (entries || []).map((entry) => ({ name, ...entry })))
      .filter((entry) => entry.family === "IPv4" && !entry.internal && !entry.address.startsWith("192.168.56."));
    const physicalInterfaces = allInterfaces.filter((entry) => !/virtual|vmware|vbox|vethernet|hyper-v|tailscale|vpn|loopback/i.test(entry.name));
    const lanInterfaces = physicalInterfaces.length ? physicalInterfaces : allInterfaces;
    console.log(`\n电脑访问：${localUrl}`);
    if (lanInterfaces.length) {
      lanInterfaces.forEach((entry) => {
        console.log(`手机访问（同一 Wi-Fi）：http://${entry.address}:${port}/  [${entry.name}]`);
      });
      console.log("如果手机无法连接，请在 Windows 防火墙中允许 Node.js 访问专用网络。");
    } else {
      console.log("未检测到局域网 IPv4 地址，请检查电脑是否连接到 Wi-Fi。");
    }
    console.log("\n按 Ctrl+C 可停止服务。\n");
    if (process.argv.includes("--open")) {
      spawn(process.env.ComSpec || "cmd.exe", ["/c", "start", "", localUrl], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      }).unref();
    }
  });
}

listen(preferredPort);
