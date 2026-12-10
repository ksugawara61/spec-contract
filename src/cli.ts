#!/usr/bin/env node
import { runCheck } from "./check.ts";

process.exit(runCheck(process.argv.slice(2), console));
