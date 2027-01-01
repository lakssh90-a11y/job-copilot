# Job Copilot
Step 1: app shell, PWA, dashboard and Kanban tracker (data stays in this browser).

    npm install
    npm run dev       # local development
    npm run build     # type check and production build

Step 2: resume checks and AI analysis. `npm run dev` does not serve `/api`;
use `npx vercel dev` to try AI analysis locally. AI uses the key from Settings.

Step 3: job search and match scoring. Add keys or company boards in Settings.
