/* eslint-disable @typescript-eslint/no-require-imports -- Metro loads this file as CommonJS. */
const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const config = getDefaultConfig(__dirname);
config.watchFolders.push(path.resolve(__dirname, "../../src/lib/game"));
module.exports = config;
