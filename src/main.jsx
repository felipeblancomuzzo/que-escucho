import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import App from './App.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import DiscosPage from './pages/DiscosPage.jsx'
import GroupsPage from './pages/GroupsPage.jsx'
import GroupPage from './pages/GroupPage.jsx'
import RankingPage from './pages/RankingPage.jsx'
import { AccountProvider } from './context/AccountContext.jsx'
import './styles/global.css'

// "/@felipe" → perfil de felipe; cualquier otra dirección vuelve al inicio
function HandleRoute() {
  const { handle } = useParams()
  if (handle?.startsWith('@') && handle.length > 1) return <ProfilePage username={handle.slice(1).toLowerCase()} />
  return <Navigate to="/" replace />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AccountProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/discos" element={<DiscosPage />} />
          <Route path="/grupos" element={<GroupsPage />} />
          <Route path="/grupos/:slug" element={<GroupPage />} />
          <Route path="/ranking" element={<RankingPage />} />
          <Route path="/:handle" element={<HandleRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AccountProvider>
    </BrowserRouter>
  </StrictMode>
)
