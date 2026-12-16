import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const target = new URL("../.env", import.meta.url);
if (existsSync(target)) {
  console.log(
    "Preserved existing backend/.env. Configure bootstrap admin credentials there if needed.",
  );
} else {
  const secret = () => randomBytes(32).toString("hex");
  const template = readFileSync(
    new URL("../.env.example", import.meta.url),
    "utf8",
  );
  const configured = template.replace(
    /^(\w+)=.*change_me.*$/gm,
    (_, key) => `${key}=${secret()}`,
  );
  writeFileSync(
    target,
    `${configured}\nBOOTSTRAP_ADMIN_EMAIL=admin@local.test\nBOOTSTRAP_ADMIN_NAME=Local Administrator\nBOOTSTRAP_ADMIN_PASSWORD=${secret()}Aa1!\n`,
    { mode: 0o600, flag: "wx" },
  );
  console.log(
    "Created ignored backend/.env with random local secrets. Admin: admin@local.test; password is BOOTSTRAP_ADMIN_PASSWORD in that file.",
  );
}
