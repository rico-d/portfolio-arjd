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
        <Route path="/ricos-hotel" element={<PublicPages page="home" />} />
        <Route path="/ricos-hotel/rooms" element={<PublicPages page="rooms" />} />
        <Route path="/ricos-hotel/rooms/:roomSlug" element={<RoomDetail />} />
        <Route path="/ricos-hotel/book/:roomSlug" element={<BookingFlow />} />
        <Route path="/ricos-hotel/manage/:reference" element={<ManageBooking />} />
        <Route path="/ricos-hotel/admin/*" element={<AdminPortal />} />
        <Route path="/ricos-hotel/restaurant" element={<PublicPages page="restaurant" />} />
        <Route path="/ricos-hotel/meetings" element={<PublicPages page="meetings" />} />
        <Route path="/ricos-hotel/gallery" element={<PublicPages page="gallery" />} />
        <Route path="/ricos-hotel/offers" element={<PublicPages page="offers" />} />
        <Route path="/ricos-hotel/about" element={<PublicPages page="about" />} />
        <Route path="/ricos-hotel/location" element={<PublicPages page="location" />} />
        <Route path="/ricos-hotel/contact" element={<PublicPages page="contact" />} />
        <Route path="/ricos-hotel/faqs" element={<PublicPages page="faqs" />} />
        <Route path="/ricos-hotel/policies" element={<PublicPages page="policies" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </PublicLayout>
  )
}
