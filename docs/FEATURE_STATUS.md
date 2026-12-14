# Feature status

| Feature | Status |
|---|---|
| Responsive landing page & mobile navigation drawer | Implemented |
| Signup/login with Supabase Auth & `?next=` redirect | Implemented |
| Campus email domain indicator | Implemented |
| Student profile edit & `profile-photos` Storage upload | Implemented |
| Student verification with private `student-documents` upload & signed preview | Implemented |
| Project browse/search/sort/skill chips & bookmarks | Implemented; demo sample data used when no live rows |
| Project posting (verified profile required by SQL policy) | Implemented |
| Project detail & workspace (`/projects/[id]`) | Implemented |
| Bidding UI + atomic `accept_bid` RPC, reject & withdraw | Implemented |
| Milestone CRUD & status transitions | Implemented |
| Delivery upload (`project-files`), signed downloads, accept & revision flow | Implemented |
| Completed-project ratings & reviews UI | Implemented |
| Student developer directory & public non-PII portfolios (`/developers`) | Implemented; sample profiles shown when no live rows |
| Multi-tab workspace dashboard (`/dashboard`) | Implemented |
| Real-time project messaging with thread sidebar (`/messages`) | Implemented |
| Trigger-backed notifications & unread badge (`/notifications`) | Implemented |
| Admin verification review (signed docs + notes) & report/dispute triage (`/admin`) | Implemented, relies on database role |
| Payment tracking & Razorpay order/webhook verification | Implemented behind server credentials (`503` when unconfigured; no money moved without live keys) |
| Production legal policies, SMTP & WAF rate limiting | Deployment configuration required |
