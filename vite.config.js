import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import catalog from './src/data/api-catalog.json' with { type: 'json' }
import { guideFiles } from './src/guide-content.js'

const guideDevEntry = {
  name: 'guide-dev-entry',
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      if (request.method === 'GET' || request.method === 'HEAD') {
        const match = request.url?.match(/^\/docs\/([a-z-]+)\/?(\?.*)?$/)
        if (match && Object.hasOwn(guideFiles, match[1])) {
          request.url = '/docs/index.html' + (match[2] || '')
        }
      }
      next()
    })
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { comments: false } } }), guideDevEntry],
  define: {
    __API_ENDPOINT_COUNT__: catalog.apiCatalog.length,
    __API_GROUP_COUNT__: catalog.apiGroups.length - 1
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'static',
    rolldownOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        docs: resolve(__dirname, 'docs/index.html'),
        api: resolve(__dirname, 'api/index.html')
      }
    }
  }
})
