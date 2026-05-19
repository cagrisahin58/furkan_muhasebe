import { buildApp } from "./app.js";
import { defaultDataFile, JsonStore } from "./store.js";

const host = process.env.API_HOST ?? "127.0.0.1";
const port = Number(process.env.API_PORT ?? 4000);
const app = await buildApp(new JsonStore(defaultDataFile()));

await app.listen({ host, port });
console.log(`Furkan Muhasebe API http://${host}:${port}`);
