import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import { BASE_PATH } from './site.config.mjs'

// GitHub Pages cannot send response headers, so CSP and referrer policy ship as
// <meta> tags. Build-only: Vite's dev server injects inline scripts a strict CSP
// would block. frame-ancestors is ignored inside <meta>, so it is not listed.
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  // Avatars come from Google; listing photos from Supabase Storage.
  "img-src 'self' data: blob: https://*.supabase.co https://*.googleusercontent.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://cloudflareinsights.com",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

function securityMeta(): Plugin {
  return {
    name: 'security-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head-prepend' },
      ]
    },
  }
}

// Absolute base (from site.config.mjs) because BrowserRouter serves nested paths
// such as /faq/<id>/, where a relative './' asset path would break.
export default defineConfig({
  base: BASE_PATH,
  plugins: [react(), tailwindcss(), securityMeta()],
  define: {
    __APP_VERSION__: JSON.stringify(
      new Date().toISOString().slice(0, 10) + '-' +
      (process.env.GITHUB_SHA?.slice(0, 7) ?? 'local')
    ),
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2020',
    rollupOptions: {
      output: {
        // Vite 8（Rolldown）僅支援函式形式的 manualChunks（物件形式型別已移除）
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@supabase')) return 'supabase-vendor';
          if (id.includes('react')) return 'react-vendor';
          return undefined;
        },
      },
    },
  },
})
