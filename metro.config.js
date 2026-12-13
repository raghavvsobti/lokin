// Learn more: https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// server/ is the Node API (deployed on Render). It has its own node_modules; the app never bundles it.
const serverDir = path.resolve(__dirname, 'server').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [...[].concat(config.resolver.blockList || []), new RegExp(`^${serverDir}[\\\\/].*`)];

module.exports = config;
