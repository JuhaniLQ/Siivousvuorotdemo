# Siivousvuorot

Siivousvuorot is a scheduling demo for cleaning companies. It helps schedulers assign recurring and extra visits, cover staff absences, and balance workloads across cleaners.

[Live demo](https://juhanilq.github.io/Siivousvuorotdemo/#/schedule)

## Demo scenario

During week 8 (February 22–26, 2027), regular cleaner Antti is on holiday. The scheduler can assign visits to their regular cleaners in bulk, then find replacements for visits left unassigned. The workload table shows each cleaner’s assigned hours for the day and week.

Choosing the first suggested replacement each time (for week 8) produced weekly workloads of 15–28 hours. Using the workload table to guide those choices narrowed the range to 20–22 hours.

## Local setup

Use Node.js 24 and npm. From the repository root, run these commands.

```sh
cd client
npm ci
npm run build:demo
npm run preview
```

Open the URL printed by Vite. The demo requires no account or backend setup.

## Architecture

The frontend uses React, Vite, and Bootstrap. The GitHub Pages demo loads sample data from bundled JSON files [`vuorot.json`](vuorot.json) and [`siivoojat.json`](siivoojat.json) and saves edits in browser storage. Each browser profile has its own schedule. **Reset demo** restores the original sample data.

The repository also includes a Spring Boot API backed by MySQL for running the app with a server.
