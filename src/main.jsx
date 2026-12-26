import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Acceso from './components/Acceso.jsx'
import ElegirHogar from './components/ElegirHogar.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Acceso>
      {(usuario) => (
        <ElegirHogar key={usuario.uid} usuario={usuario}>
          {({ codigo }) => <App usuario={usuario} codigo={codigo} />}
        </ElegirHogar>
      )}
    </Acceso>
  </StrictMode>,
)
