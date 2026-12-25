import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Pre-bundling would separate ONNX Runtime from its .wasm file in the dev server.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
