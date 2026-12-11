import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.MORE_FLUENT_PORT ?? 4173);
const routes = new Map([
  ["/more-fluent/", ["index.html", "text/html; charset=utf-8"]],
  ["/more-fluent/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/more-fluent/sw.js", ["sw.js", "text/javascript; charset=utf-8"]],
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
  console.log(`http://127.0.0.1:${port}/more-fluent/`);
});
