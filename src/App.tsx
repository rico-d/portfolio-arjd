import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import ECommerce from './pages/ECommerce/ECommerce'
import './App.css'
import Tables from './pages/WorkerManagement/Tables'
import Loans from './pages/Loans/Loans'
import DocumentIntake from './pages/DocumentIntake/DocumentIntake'
import MigrationTool from './pages/LedgerBridge/MigrationTool'
import HousingAdmin from './pages/HousingAdmin/HousingAdmin'

const MathTutor = lazy(() => import('./pages/MathTutor/MathTutor'))
const RicosHotel = lazy(() => import('./pages/RicosHotel/RicosHotel'))
const Omorson = lazy(() => import('./pages/Omorson/Omorson'))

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
        <Route
          path="/ricos-hotel/*"
          element={
            <Suspense fallback={<div className="hotel-loading" role="status">Loading Rico's Hotel demo...</div>}>
              <RicosHotel />
            </Suspense>
          }
        />
        <Route
          path="/math-tutor"
          element={
            <Suspense fallback={<div className="math-tutor-loading">Loading Math Tutor demo...</div>}>
              <MathTutor />
            </Suspense>
          }
        />
        <Route
          path="/omorson/*"
          element={
            <Suspense fallback={<div className="omorson-loading" role="status">Loading Omorson sample...</div>}>
              <Omorson />
            </Suspense>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
