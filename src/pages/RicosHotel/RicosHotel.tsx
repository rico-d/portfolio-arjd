import { Route, Routes } from 'react-router-dom'
import PublicLayout from '../../components/RicosHotel/public/PublicLayout'
import PublicPages, { NotFoundPage } from '../../components/RicosHotel/public/PublicPages'
import RoomDetail from '../../components/RicosHotel/public/RoomDetail'
import { BookingFlow, ManageBooking } from '../../components/RicosHotel/booking/BookingFlow'
import AdminPortal from '../../components/RicosHotel/admin/AdminPortal'
import './RicosHotel.scss'

export default function RicosHotel() {
  return (
    <PublicLayout>
      <Routes>
        <Route index element={<PublicPages page="home" />} />
        <Route path="rooms" element={<PublicPages page="rooms" />} />
        <Route path="rooms/:roomSlug" element={<RoomDetail />} />
        <Route path="book/:roomSlug" element={<BookingFlow />} />
        <Route path="manage/:reference" element={<ManageBooking />} />
        <Route path="admin/*" element={<AdminPortal />} />
        <Route path="restaurant" element={<PublicPages page="restaurant" />} />
        <Route path="meetings" element={<PublicPages page="meetings" />} />
        <Route path="gallery" element={<PublicPages page="gallery" />} />
        <Route path="offers" element={<PublicPages page="offers" />} />
        <Route path="about" element={<PublicPages page="about" />} />
        <Route path="location" element={<PublicPages page="location" />} />
        <Route path="contact" element={<PublicPages page="contact" />} />
        <Route path="faqs" element={<PublicPages page="faqs" />} />
        <Route path="policies" element={<PublicPages page="policies" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </PublicLayout>
  )
}
