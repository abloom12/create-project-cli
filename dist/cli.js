#!/usr/bin/env node
import { parseArgs, styleText } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { createProject } from "./create-project.js";
try {
    const { values, positionals } = parseArgs({
        options: {
            help: { type: "boolean", short: "h" },
            version: { type: "boolean", short: "v" },
        },
        allowPositionals: true,
    });
    if (positionals.length > 1) {
        throw new Error("Specify at most one destination.");
    }
    if (values.help) {
        console.log(`${styleText("bold", "Usage")}  npx github:abloom12/create-project-cli [destination]

  Omit the destination to choose it interactively.
  Use . for the current directory.

  -h, --help     Show usage
  -v, --version  Show the CLI version`);
    }
    else if (values.version) {
        console.log(pkg.version);
    }
    else {
        await createProject(positionals[0]);
    }
}
catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(styleText("red", "Error", { stream: process.stderr }), message);
    console.error("Run with --help for usage.");
    process.exitCode = 1;
}
