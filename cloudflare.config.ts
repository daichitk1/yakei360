import { defineConfig } from 'cf/config';
// 夜景360：dist/ の中身だけを置く（サーバー側のプログラムはない）
export default defineConfig({
  worker: {
    name: 'yakei360',
    compatibilityDate: '2026-12-23',
    domains: ['yakei360.cat-and-mountain.com'],
    workersDev: false,
    previewUrls: false,
  },
});
