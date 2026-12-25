import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import ECommerce from './pages/ECommerce'
import './App.css'
import Tables from './pages/Tables'
import Loans from './pages/Loans'
import DocumentIntake from './pages/DocumentIntake'
import MigrationTool from './pages/MigrationTool'
import HousingAdmin from './pages/HousingAdmin'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/tables" element={<Tables />} />
        <Route path="/ecommerce" element={<ECommerce />} />
        <Route path="/loans" element={<Loans />} />
        <Route path="/document-intake" element={<DocumentIntake />} />
        <Route path="/migration-tool" element={<MigrationTool />} />
        <Route path="/housing-admin" element={<HousingAdmin />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
