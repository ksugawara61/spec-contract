#!/usr/bin/env node
import { runCheck } from "./usecase/check/run-check.ts";
import { runSync } from "./usecase/sync/run-sync.ts";

process.exit(
  process.argv[2] === "sync"
    ? runSync(process.argv.slice(3), console)
    : runCheck(process.argv.slice(2), console),
);
