// Import order matters: env first, then Sentry, then the app.
import "./env.js";
import "./instrument.js";
import { createApp } from "./bootstrap.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const app = await createApp({ config });
await app.listen(config.port);
