// Copies Scramjet's browser files into public/ so the host can serve them as static files.
import fs from "node:fs/promises";

const mod = (p) => "node_modules/@mercuryworkshop/" + p;
const files = {
  "scram/scramjet.js": mod("scramjet/dist/scramjet.js"),
  "scram/scramjet.wasm": mod("scramjet/dist/scramjet.wasm"),
  "scram/scramjet-utils.js": mod("scramjet-utils/dist/scramjet-utils.js"),
  "controller/controller.api.js": mod("scramjet-controller/dist/controller.api.js"),
  "controller/controller.inject.js": mod("scramjet-controller/dist/controller.inject.js"),
  "controller/controller.sw.js": mod("scramjet-controller/dist/controller.sw.js"),
  "clients/libcurl-client.js": mod("libcurl-transport/dist/index.js"),
};
for (const [to, from] of Object.entries(files)) {
  await fs.mkdir("public/" + to.split("/")[0], { recursive: true });
  await fs.copyFile(from, "public/" + to);
}

// Chrome crashes the tab (STATUS_BREAKPOINT) when a framed page such as YouTube runs a
// view transition, so skip the animation in proxied pages. The page still updates.
await fs.appendFile("public/controller/controller.inject.js", `
;(() => {
  for (const proto of [globalThis.Document?.prototype, globalThis.Element?.prototype]) {
    const start = proto?.startViewTransition;
    if (!start) continue;
    proto.startViewTransition = function (...args) {
      const transition = start.apply(this, args);
      transition.ready.catch(() => {});
      transition.skipTransition();
      return transition;
    };
  }
})();
`);

await fs.writeFile("public/sw.js", `importScripts("/controller/controller.sw.js");
addEventListener("fetch", (e) => {
  if ($scramjetController.shouldRoute(e)) e.respondWith($scramjetController.route(e));
});
`);

const config = {
  transport: "libcurl",
  swPath: "/sw.js",
  wispPath: "/wisp/",
  libcurlClientPath: "/clients/libcurl-client.js",
  scramjetBundlePath: "/scram/scramjet.js",
  scramjetWasmPath: "/scram/scramjet.wasm",
  scramjetUtilsBundlePath: "/scram/scramjet-utils.js",
  scramjetControllerApiPath: "/controller/controller.api.js",
  scramjetControllerInjectPath: "/controller/controller.inject.js",
  scramjetControllerSwPath: "/controller/controller.sw.js",
};
const client = await fs.readFile(mod("proxy-bootstrap/dist/bootstrap-client.js"));
await fs.writeFile("public/bootstrap-init.js", `async function initBootstrap() {
  const { init } = await import("data:text/javascript;base64,${client.toString("base64")}");
  return init(${JSON.stringify(config)});
}
`);
