#!/usr/bin/env bash
set -e
cd ~/rebar-calculator

node -e '
const fs = require("fs");
const path = require("path");

function patchDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) patchDir(full);
    else if (entry.isFile() && entry.name.endsWith(".js")) {
      let src = fs.readFileSync(full, "utf8");
      src = src.replace(
        /(from\s+["\x27]\.\.?\/[^"\x27]+?)(?<!\.js)(["\x27])/g,
        "$1.js$2"
      );
      fs.writeFileSync(full, src, "utf8");
    }
  }
}

patchDir("src/logic");
patchDir("tests");
console.log("Updated relative imports with .js extensions.");
'
