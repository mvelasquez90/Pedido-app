import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import preciosWeb from './api/precios-web.js'

// En desarrollo no están las funciones de Vercel: se atiende la que usa el comparador.
const apiLocal = {
  name: 'api-local',
  configureServer(server) {
    server.middlewares.use('/api/precios-web', (req, res) => {
      req.query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams)
      res.status = codigo => {
        res.statusCode = codigo
        return res
      }
      res.json = datos => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(datos))
      }
      preciosWeb(req, res)
    })
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiLocal],
})
