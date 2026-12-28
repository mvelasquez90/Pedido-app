import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import preciosWeb from './api/precios-web.js'
import promosBancarias from './api/promos-bancarias.js'

// En desarrollo no están las funciones de Vercel: se atienden las que usa el comparador.
const apiLocal = {
  name: 'api-local',
  configureServer(server) {
    const atender = funcion => (req, res) => {
      req.query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams)
      res.status = codigo => {
        res.statusCode = codigo
        return res
      }
      res.json = datos => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(datos))
      }
      funcion(req, res)
    }
    server.middlewares.use('/api/precios-web', atender(preciosWeb))
    server.middlewares.use('/api/promos-bancarias', atender(promosBancarias))
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiLocal],
  // El ensayo de la bienvenida (`?nuevo`) está solo en los enlaces de prueba de Vercel: en producción no se incluye.
  define: { 'import.meta.env.ENSAYO': JSON.stringify(process.env.VERCEL_ENV === 'preview') },
})
