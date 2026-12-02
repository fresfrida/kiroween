# My Horror Diary

Write an ordinary school-day journal entry; a fixed cast of school characters turns it into a
horror story at an intensity you pick (1 unsettling to 5 gory). A single toy-block school map
changes in place as the story is read. Built for the Kiroween 2026 hackathon (Costume Contest).

This repository is scaffolded with Vite + React + TypeScript. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.

## Run locally

```bash
npm install
npm run dev
```

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check then produce a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Lint with ESLint (TypeScript aware) |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run test` | Run the Vitest suite |

## Environment variables

The LLM provider is configured through server-side env vars. Copy `.env.example` to `.env` and
fill in your own values. These are **never** exposed to the browser (no `VITE_` prefix).

## License

[MIT](LICENSE) © 2026 fresfrida
