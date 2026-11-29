import type { RegisteredCommand } from "../runner.ts";
import { demoCommand } from "./demo.ts";
import { statusCommand } from "./status.ts";

export const commands: readonly RegisteredCommand[] = [statusCommand, demoCommand];
