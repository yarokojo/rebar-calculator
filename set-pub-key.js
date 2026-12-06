import fs from "fs";

const PUB_KEY = "2afe71c991a14d5914379b78b004e6f640c598d5c9df99b8439e427cfa533b7a";
const filePath = "src/pro/proEntitlement.js";
let code = fs.readFileSync(filePath, "utf8");

if (!code.includes("YOUR_64_CHAR_PUBLIC_KEY_HEX")) {
  throw new Error("Placeholder YOUR_64_CHAR_PUBLIC_KEY_HEX not found in src/pro/proEntitlement.js");
}

code = code.replace("YOUR_64_CHAR_PUBLIC_KEY_HEX", PUB_KEY);
fs.writeFileSync(filePath, code, "utf8");
console.log("Updated ENTITLEMENT_PUBLIC_KEY_HEX in src/pro/proEntitlement.js");
