# SeatNaija

Cinema ticket booking for Nigeria. Guests book seats and pay in naira with no account. Cinema staff scan QR tickets at the door.

## Run it locally

Needs Node.js 22.13 or newer (the database uses Node's built-in SQLite).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. With `PAYMENT_MODE=demo`, checkout takes no real payment.

## Staff accounts (cinema portal at /portal)

```bash
read -rp "Name: " STAFF_NAME
read -rp "Email: " STAFF_EMAIL
read -rp "Role (admin or cinema): " STAFF_ROLE
read -rp "Cinema id (cinema role only): " STAFF_CINEMA
read -rsp "Password: " STAFF_PASSWORD; echo
export STAFF_NAME STAFF_EMAIL STAFF_ROLE STAFF_CINEMA STAFF_PASSWORD
node scripts/create-staff.mjs
```

## Notes

- The database is a local file in `data/` and is not shared. Each person has their own.
- Movies, cinemas and showtimes currently live in `src/data/`. Showtimes are sample data.
- Never commit `.env.local` or real API keys.

## Working together

Branch off `main`, open a pull request, and have the other person look at it before merging.
# seatnaija
