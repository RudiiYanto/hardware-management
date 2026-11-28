# Hardware Management

IT asset inventory, maintenance schedules, equipment requests, QR labels, and reporting built with Next.js, React, TypeScript, and MySQL.

This public repository contains application source only. Local databases, SQL data exports, environment files, build output, and local diagnostics are excluded. Provision the required MySQL schema separately and configure `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` in a local `.env.local` file before using database-backed features. The local Docker Compose configuration also expects the database initialization export to be supplied separately.

Production build verification: `npm ci` followed by `npm run build`.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
"# Hardware-Management" 
"# Hardware-Management" 
"# Hardware-Management"

## Interactive browser demo

[Open Hardware Management](https://rudiiyanto.github.io/hardware-management/)

This portfolio edition runs entirely in your browser with fictional, in-memory sample data. No installation, login, database, or production service is required. Changes reset when you refresh the page or select **Reset this demo**. Email sending is simulated; label printing uses the browser print dialog; material processing uses a simplified CSV workflow.

The standalone demo is in `docs/`. GitHub Pages publishes from **main /docs**. Application master folders are maintained separately and are not modified by this demo.

To run locally, serve `docs/` with any static HTTP server, for example `python -m http.server 8080 --directory docs`, then open `http://localhost:8080/`.

A root `index.html` also forwards visitors to the demo when Pages is configured to publish from main / (root).
