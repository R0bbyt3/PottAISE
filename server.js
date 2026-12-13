const http = require("node:http");
const os = require("node:os");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const QR = require("qrcode");
const Game = require("./game");
const game = new Game();
const port = Number(process.env.PORT || 3456);
let interfaces = {};
try {
  interfaces = os.networkInterfaces();
} catch {
  console.warn("Informe o endereço da rede em LAN_IP.");
}
const ips = process.env.LAN_IP
  ? [process.env.LAN_IP]
  : Object.values(interfaces)
      .flat()
      .filter((x) => x.family === "IPv4" && !x.internal)
      .map((x) => x.address);
ips.sort(
  (a, b) => Number(b.startsWith("192.168.")) - Number(a.startsWith("192.168.")),
);
const links = ips.map((ip) => "http://" + ip + ":" + port);
const files = {
  "/logo.svg": "logo.svg",
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
};
for (const [name, weight] of [
  ["barlow-condensed", 900],
  ["dm-sans", 500],
]) {
  files["/" + name + ".woff2"] =
    "node_modules/@fontsource/" +
    name +
    "/files/" +
    name +
    "-latin-" +
    weight +
    "-normal.woff2";
}
const types = {
  svg: "image/svg+xml",
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  woff2: "font/woff2",
};
const server = http.createServer(async (req, res) => {
  const local =
    req.socket.remoteAddress === "127.0.0.1" &&
    ["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host);
  const admin = local && req.headers["x-panel"] === "1";
  function send(body, type = "application/json", status = 200) {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
    });
    res.end(body);
  }
  try {
    const path = req.url;
    if (Object.hasOwn(files, path) || (path === "/painel" && local)) {
      const file = files[path] || files["/"];
      const token = req.headers.cookie?.match(
        /(?:^|; )pote=([a-f0-9-]{36})(?:;|$)/,
      )?.[1];
      if (!token)
        res.setHeader(
          "Set-Cookie",
          "pote=" + randomUUID() + "; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax",
        );
      return send(
        fs.readFileSync(__dirname + "/" + file),
        types[file.split(".").pop()],
      );
    }
    if (local && path.startsWith("/qr/")) {
      const link = links[Number(path.slice(4))];
      if (link)
        return send(
          await QR.toBuffer(link, { width: 480, margin: 3 }),
          "image/png",
        );
    }
    if (path !== "/api") return send("", "text/plain", 404);
    const token = req.headers.cookie?.match(
      /(?:^|; )pote=([a-f0-9-]{36})(?:;|$)/,
    )?.[1];
    if (!token) throw Error("Ative os cookies e atualize a página.");
    if (req.method === "POST") {
      if (
        req.headers["content-type"] !== "application/json" ||
        req.headers.origin !== "http://" + req.headers.host
      )
        throw Error("Origem inválida.");
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) throw Error("Envio muito grande.");
      }
      game.act(token, admin, JSON.parse(body));
    }
    return send(
      JSON.stringify({
        ...game.view(token, admin),
        links: admin ? links : undefined,
      }),
    );
  } catch (e) {
    send(JSON.stringify({ error: e.message }), "application/json", 400);
  }
});
server.listen(port, "0.0.0.0", () => {
  const url = "http://127.0.0.1:" + port + "/painel";
  console.log("Abra no notebook → " + url);
  console.log("Celulares na mesma rede → " + links.join(" ou "));
  if (!process.env.NO_OPEN) {
    const command = {
      win32: ["cmd", ["/c", "start", "", url]],
      darwin: ["open", [url]],
      linux: ["xdg-open", [url]],
    }[process.platform];
    if (command)
      require("node:child_process")
        .spawn(...command, { stdio: "ignore" })
        .on("error", () => {});
  }
});
