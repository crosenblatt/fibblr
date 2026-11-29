const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");
const convexRoot = path.resolve(monorepoRoot, "convex");

const config = getDefaultConfig(projectRoot);

// Only watch Convex (shared API types), not the entire monorepo root.
config.watchFolders = [convexRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
