// The Wisp WebSocket server that carries Scramjet's traffic.
import { createServer } from "node:http";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const server = createServer((req, res) => res.end("wisp"));
server.on("upgrade", (req, socket, head) => {
  req.url = "/wisp/"; // wisp-js expects a trailing slash
  wisp.routeRequest(req, socket, head);
});
export default server;
