import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './theme-colors.css'
import './beui/theme.css'
import './styles.css'
import './roadmap/roadmap.css'
import './beui/interaction.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
