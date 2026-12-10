#!/usr/bin/env node
import { runCheck } from "./check.ts";
import { runSync } from "./sync.ts";

process.exit(
  process.argv[2] === "sync"
    ? runSync(process.argv.slice(3), console)
    : runCheck(process.argv.slice(2), console),
);
