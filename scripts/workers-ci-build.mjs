// Workers Builds skips the build command on preview (non-production) builds and goes
// straight to `wrangler preview`, which needs dist/. Build right after `npm clean-install`
// there. Locally and in GitHub Actions WORKERS_CI is unset, so this does nothing.
import { execSync } from "node:child_process";
import process from "node:process";

if (process.env.WORKERS_CI === "1") {
  execSync("npm run build", { stdio: "inherit" });
}
