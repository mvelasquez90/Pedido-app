import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Acceso from './components/Acceso.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Acceso>
      {(usuario) => <App key={usuario.uid} usuario={usuario} />}
    </Acceso>
  </StrictMode>,
)
