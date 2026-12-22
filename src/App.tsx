import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import ECommerce from './pages/ECommerce'
import './App.css'
import Tables from './pages/Tables'
import Loans from './pages/Loans'
import DocumentIntake from './pages/DocumentIntake'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/tables" element={<Tables />} />
        <Route path="/ecommerce" element={<ECommerce />} />
        <Route path="/loans" element={<Loans />} />
        <Route path="/samples/document-intake" element={<DocumentIntake />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
