// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite 웹 지원: wasm 에셋 추가 (https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/#web-setup)
config.resolver.assetExts.push('wasm');

// expo-sqlite 웹 지원: SharedArrayBuffer 사용을 위한 헤더 (개발 서버용)
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
