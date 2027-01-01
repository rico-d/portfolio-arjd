# Rico's Hotel User and Admin Manual

## Guest demo

Search rooms, choose a room, review itemised PHP charges and create a 15-minute hold.
The checkout accepts fictional guest details only. The mock payment can succeed,
fail, time out, repeat or arrive late.

The secure manage link is a browser-fragment demo. It must not be shared as a
production credential. A real booking reference alone never grants access.

## Admin demo

Open `/ricos-hotel/admin` and switch roles:

- **Admin:** all demo sections
- **Front desk:** operations, inventory and reports
- **Sales:** reservations, content and enquiries
- **Finance:** reservations, reports and audit
- **Content editor:** content and enquiries
- **Viewer:** read-only dashboards and reports

Demo role switching is not authentication. Production role enforcement belongs
on the server, with separate accounts, sessions and MFA.
