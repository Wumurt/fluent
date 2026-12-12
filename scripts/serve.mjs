import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.FLUENT_PORT ?? 4173);
const routes = new Map([
  ["/fluent/", ["index.html", "text/html; charset=utf-8"]],
  ["/fluent/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/fluent/grammar.js", ["grammar.js", "text/javascript; charset=utf-8"]],
  ["/fluent/sw.js", ["sw.js", "text/javascript; charset=utf-8"]],
]);

createServer(async (request, response) => {
  const [path] = request.url.split("?");
  const file = routes.get(path);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  const [name, type] = file;
  try {
    const content = await readFile(new URL(`../${name}`, import.meta.url));
    response.writeHead(200, { "Content-Type": type }).end(content);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`http://127.0.0.1:${port}/fluent/`);
});
