/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import { probeUltramanAssets } from './tools/probe-private-theme.mjs';

function privateThemeProbePlugin(): Plugin {
  return {
    name: 'private-theme-probe',
    config() {
      const probe = probeUltramanAssets();
      return {
        define: {
          __ULTRAMAN_ASSETS__: JSON.stringify(probe),
        },
      };
    },
  };
}

// Content-Security-Policy for the shipped build. Injected as a <meta> tag because the
// common game hosts (itch.io, GitHub Pages) do not let you set response headers.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig({
  base: './',
  // 出题器测试一次跑几千关，机器忙时会超过默认的 5 秒
  test: { testTimeout: 30000 },
  plugins: [privateThemeProbePlugin(), contentSecurityPolicy()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] },
      },
    },
  },
});
