// Stops the server early on a Node.js version older than package.json's
// "engines.node" (e.g. ">=22"), instead of failing later in odd ways.
// Imported first by server/index.js.
import { readFileSync } from "fs";
import { isNodeVersionSupported } from "./nodeVersion.js";

const { engines } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);

if (!isNodeVersionSupported(process.version, engines?.node)) {
  console.error(
    `Kinkograph needs Node.js ${engines.node}, but this is ${process.version}. ` +
      "Switch with `nvm use` (see .nvmrc) or install Node.js 22.",
  );
  process.exit(1);
}
