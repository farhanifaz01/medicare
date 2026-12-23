# Live Demo Guide

Steps for the 10-minute live demo at the final defense.

## Before the demo

1. Start the backend: `cd backend`, then `npm install` (first time only) and `npm run dev`. It runs on http://localhost:5000.
2. Start the frontend in a second terminal: `cd frontend`, then `npm install` (first time only) and `npm run dev`. Open http://localhost:5173.
3. Set the browser window to at least 1280 px wide.

## Demo accounts

| Role | E-mail | Password |
| :--- | :--- | :--- |
| Admin | admin@medicare.com | Admin123! |
| Doctor | sarah.johnson@medicare.com | Doctor123! |
| Patient | john.doe@example.com | Patient123! |

## Demo flow

1. **Guest:** open the home page, then Find a Doctor. Search by name and filter by specialty.
2. **Patient:** log in, choose a doctor, pick a date and a free time slot, and book. Show the booking reference and the Pending status.
3. **Double booking:** try to book the same slot again and show the error message.
4. **Doctor:** log in as Dr. Sarah Johnson, confirm the request, then mark it Completed.
5. **Review:** log in as the patient again and leave a review for the completed visit.
6. **Admin:** log in as admin and show the statistics, doctor management and user activation.
7. **Tests:** in `backend`, run `npm test` and show that all 18 tests pass.
