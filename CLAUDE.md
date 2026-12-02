# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Scrabble score tracking application built on React Router 8 in framework mode (the app began as a Remix Indie Stack project). It allows users to create games, track multiple players, and record scores throughout the game with turn-by-turn play.

**Target Platform**: Progressive Web App (PWA) optimized for mobile browsers, specifically iPhone devices. The app is designed to be installed on the iPhone home screen and used as a native-like experience.

## Common Commands

### Development

```bash
npm run dev              # Start the Vite dev server (port 3000) with MSW mocks
npm run build            # Build production bundle (build/client and build/server)
npm start                # Run production server
npm run start:mocks      # Run production server with MSW mocks
```

### Testing

```bash
npm test                 # Run Vitest unit tests (watch mode)
npm run test -- --run    # Run Vitest once without watch mode
npm run test:e2e:dev     # Open Cypress for interactive e2e testing
npm run test:e2e:run     # Run Cypress e2e tests headlessly
npm run validate         # Run all tests, lint, format check, typecheck, and e2e
```

### Code Quality

```bash
npm run lint             # Run ESLint 9 (flat config in eslint.config.mjs)
npm run typecheck        # Generate route types (react-router typegen), then run TypeScript type checking
npm run format           # Format code with Prettier
npm run format:check     # Check formatting without changing files (CI runs this and fails on any unformatted file)
```

Lint rule exceptions: prefer fixing the code. If a rule does not fit the project,
turn it off in `eslint.config.mjs` with a comment saying why. If fixing needs a
bigger change, add an inline `eslint-disable-next-line <rule> -- <issue URL>` that
links a follow-up GitHub issue (ESLint warns when a disable is no longer needed).

### Database

```bash
npm run generate         # Generate the Prisma client into generated/ (gitignored)
npm run setup            # Reset database and run seed (prisma migrate dev + generate + seed)
npx prisma migrate dev   # Create and apply new migration
npx prisma db seed       # Seed database with test data
npx prisma studio        # Open Prisma Studio UI
```

Prisma 7 does not generate the client on `npm install`, so run `npm run generate` after installing, after pulling
a schema change, and after editing `prisma/schema.prisma` (`npm run dev` and `npm run validate` do it for you). The
client is imported by relative path (`../generated/prisma/client`), and the CLI is configured in `prisma.config.ts`.

The app talks to SQLite through the `better-sqlite3` driver adapter (`app/db.server.ts`). Two things to know:

- `DATABASE_URL` is `file:./prisma/data.db`, relative to the repo root, with no `?query` suffix. The adapter treats
  anything after the path as part of the filename and silently opens a new empty database.
- Dates are stored as integer epoch milliseconds, which is what Prisma 5 wrote, via `timestampFormat: "unixepoch-ms"`.
  Do not change it on an existing database: the adapter's default (ISO text) would mix two formats in one column.

## Library Usage Guidelines

**IMPORTANT**: Always use existing project dependencies instead of writing custom implementations.

### Before Writing Custom Code

1. **Check `package.json`** for existing libraries that solve the problem
2. **Search for existing utilities** in the codebase (`app/utils/`, `app/components/`)
3. **Only write custom code** if no suitable library or utility exists

### Common Libraries Available

- **date-fns** (`^4.1.0`): Date formatting, manipulation, and parsing
  - Use `format()` for date formatting instead of custom logic
  - Example: `format(date, "do MMM yyyy")` → "16th Feb 2026"
- **React Router** (`react-router`): Forms, navigation, data loading
- **React**: Component patterns, hooks
- **Tailwind CSS**: Styling (prefer utility classes over custom CSS)

### When to Write Custom Code

- No existing library provides the functionality
- The existing library is overkill for a simple use case
- Performance or bundle size concerns with existing solutions

**Rationale**: Using established libraries reduces bugs, maintenance burden, and keeps code consistent with project standards.

## Pull Request Guidelines

**PR descriptions must focus on "why", not "what".** The reviewer can see what changed in the diff — what they need from the description is the motivation, context, and reasoning behind the change. Explain the problem being solved, the user need being addressed, or why the previous behavior was insufficient. Avoid restating the diff (e.g., listing files changed or functions added). The PR template's first section is "Why" — lead with that.

### Screenshot Workflow

When creating pull requests with visual changes:

1. **Capture screenshots** at multiple viewports:

   - Mobile: 375px width
   - Tablet: 768px width
   - Desktop: 1920px width

2. **Store in repo**: Save to `docs/screenshots/###-feature-name/`

   - Naming: `before-375px.png`, `after-375px.png`, etc.
   - Commit to feature branch

3. **Reference from main**: In PR descriptions, reference screenshots from main branch:

   - Pattern: `https://github.com/USER/REPO/blob/main/docs/screenshots/###-feature/after-375px.png?raw=true`
   - This ensures screenshots persist after branch deletion
   - Enables automated PR creation via `gh` CLI

4. **Benefits**:
   - Screenshots survive branch cleanup
   - AI agents can fully automate PR creation
   - Permanent documentation in version control
   - Trade-off: Increases repo size (acceptable for documentation)

## Architecture

### Database Schema (Prisma + SQLite)

The data model centers around multiplayer Scrabble games:

- **User**: Authentication and owns games/players
- **Password**: Separate table for bcrypt hashes (cascade delete with User)
- **Player**: Reusable player profiles (e.g., "Alice", "Bob") owned by a User
- **Game**: A game session linking multiple Players, owned by a User
- **Score**: Individual point entries linked to both a Player and Game

Key relationships:

- A Game has many Players (many-to-many)
- A Game has many Scores
- A Player has many Scores
- Scores link Player → Game for turn-by-turn tracking

### Core Game Logic

**app/game-utils.ts**: Contains `getNextPlayerToPlay()` which determines turn order by:

1. Finding the last score entry
2. Cycling through players array in order
3. Wrapping to first player after last player

**app/models/game.server.ts**: Database operations including:

- `getGame()`: Fetches game with scores and calculates `totalScore` for each player
- `createGame()`: Creates game with connected players
- `addScore()`: Records points for a player's turn
- `completeGame()`/`reopenGame()`: Toggle game completion status

The `EnhancedGame` type augments Prisma's Game model with:

- `PlayerWithScores[]` - players with their scores array and computed totalScore
- Used throughout the app for displaying game state

### Routes & User Flow

**File-based routing** with React Router's flat route convention (`flatRoutes()` from `@react-router/fs-routes`, in `app/routes.ts`). Every non-test file in `app/routes/` is a route, named for its URL: a `.` is a `/`, `$` is a param, `_index` is the index route. Rules that matter here:

- A route nests inside the route whose name is its prefix, so `games.new.tsx` renders inside `games.tsx`.
- A **trailing underscore** on a segment stops that nesting while keeping the URL: `games.players_.$playerId.tsx` is `/games/players/:playerId` inside `games.tsx`, not inside `games.players.tsx`. The same is why `compare_` and `$gameId_` are written that way. A missing underscore nests the page in the wrong layout and it renders blank.
- Tests sit beside their routes (`*.test.tsx`) and are ignored as routes by the glob in `app/routes.ts`.
- To check a change, run `npx react-router routes --json` before and after and compare URLs and nesting.

- **app/routes/games.new.tsx**: Create game by selecting existing players or adding new ones
- **app/routes/games.$gameId.tsx**: Game summary showing final scores and winner
- **app/routes/games.$gameId_.play.$playerId.tsx**: Active play screen where:
  - Current player's turn is shown
  - Score input with +/- buttons for negative scores (iOS-friendly)
  - Displays all players' scores in columns
  - Highlights leading player with yellow background
  - Allows switching turns manually or completing the game
- **app/routes/games.compare\_.$playerOne.$playerTwo.tsx**: Head-to-head player comparison
- **app/routes/anagram.tsx**: Utility for finding anagrams (unrelated to scoring)

### Session Management

**app/session.server.ts**: Cookie-based sessions with helpers:

- `requireUserId()`: Enforces authentication
- `getUser()`: Retrieves current user from session
- `createUserSession()`: Sets cookie after login

### Testing Architecture

**Vitest** (unit tests): Co-located `.test.ts` files using `@testing-library/react` for component tests. Key files:

- app/game-utils.test.ts
- app/models/game.server.test.ts
- app/routes/games.\*.test.tsx

**Writing tests:** assert behaviour inline, and keep each test readable at a glance. Do not assert transport details (such as "returns a Response" or "status is 200"); assert the data or outcome that matters. Avoid helpers that wrap or unwrap results or depend on framework internals, since they hide what is being checked. Share a helper only when the same non-trivial setup repeats across several files.

**Cypress** (e2e tests): Located in `cypress/e2e/`:

- **cypress/support/commands.ts**: Custom commands for game workflows:
  - `cy.login()`: Authenticates test user
  - `cy.createGameWithPlayers(players)`: Full game setup flow with player creation
  - `cy.submitScore(score)`: Submits score and waits for navigation
  - `cy.togglePlusScoreSign()`/`cy.toggleNegativeScoreSign()`: Toggle score sign with +/- buttons
  - `cy.checkButtonStates(minusEnabled, plusEnabled)`: Verify button states
  - All commands include proper intercepts and waits for reliability
- Tests use `cy.cleanupUser()` in `afterEach()` to delete test users

**CRITICAL Cypress Best Practices - Avoiding Flaky Tests:**

1. **NEVER use arbitrary `cy.wait(milliseconds)` with fixed timeouts** - This is a code smell and leads to flaky tests in CI

2. **ALWAYS use assertion-based waiting** - Cypress automatically retries assertions for up to 4 seconds:

   ```typescript
   // ❌ BAD - Arbitrary wait, will be flaky
   cy.get("input").type("10");
   cy.wait(200); // Hope 200ms is enough?

   // ✅ GOOD - Wait for actual state
   cy.get("input").type("10").should("have.value", "10");
   ```

3. **Wait for React state updates after user input** - Our app uses React state (`useState`, `onChange`), which updates asynchronously:

   ```typescript
   // ❌ BAD - Next command runs before React finishes updating
   cy.findByRole("spinbutton").clear().type("10");
   cy.findByRole("button", { name: "-" }).click(); // May operate on stale state

   // ✅ GOOD - Explicitly wait for value to be set
   cy.findByRole("spinbutton").clear().type("10").should("have.value", "10"); // Waits until React state updates
   cy.findByRole("button", { name: "-" }).click(); // Now safe to interact
   ```

4. **Assert element states before interaction** - Ensure elements are in the expected state:

   ```typescript
   // ✅ GOOD - Verify state before clicking
   cy.findByRole("button", { name: "-" })
     .should("be.visible")
     .and("not.be.disabled")
     .click();
   ```

5. **Trust Cypress's built-in retry logic** - Commands like `.should()`, `.contains()`, and `.find()` automatically retry. Don't add waits after them.

6. **For number inputs with `.clear()`** - Always verify the new value was set:

   ```typescript
   // ❌ BAD - clear() can leave input in transient state
   cy.get('input[type="number"]').clear().type("42");

   // ✅ GOOD - Verify value is actually "42"
   cy.get('input[type="number"]').clear().type("42").should("have.value", "42");
   ```

**Why This Matters**: Our score input uses `<input type="number">` with React `onChange` handlers. The DOM and React state don't update instantly - there's an asynchronous delay. Tests that don't wait for actual state changes will see stale values and fail intermittently, especially in CI environments that may be slower than local development machines.

**MSW (Mock Service Worker)**: API mocking for development and testing. Configured in `mocks/` directory. It is a CommonJS file (`mocks/index.cjs`) preloaded with `binode --require`, because the repo is ESM (`"type": "module"`).

### CI/CD

**GitHub Actions** (.github/workflows/deploy.yml):

- Runs on push to `main` (production) and `dev` (staging) branches
- Jobs: lint → typecheck → vitest → cypress → deploy
- Cypress runs with build server on port 8811
- Auto-deploys to Fly.io after all tests pass

### Styling

- **Tailwind CSS** for all styling. The app is built by Vite with the React Router plugin (`vite.config.ts`, `react-router.config.ts`); Tailwind and autoprefixer run through `postcss.config.js`, and `tailwind.config.cjs` stays CommonJS. `root.tsx` imports the stylesheet as `~/tailwind.css?url`
- **Avoid inline `style` attributes**: Use Tailwind utility classes instead of inline styles wherever possible. Only use inline styles when absolutely necessary (e.g., dynamic values that can't be predetermined)
- Custom colors: `blue-primary`, `green-primary/secondary`, `purple-primary/secondary`, `red-primary/secondary`
- Mobile-first responsive design (primary target: iPhone)
- Progressive Web App (PWA) capabilities:
  - `manifest.json` for app installation
  - `apple-touch-icon` for iPhone home screen icon
  - `apple-mobile-web-app-capable` meta tag for standalone mode
  - Routes can override default manifest (e.g., anagram route has custom manifest)

### Important Patterns

1. **Server-side data models**: Files ending in `.server.ts` contain Prisma queries and business logic that only runs on the server
2. **Type safety**: Prisma types (`Game`, `Player`, `Score`) are re-exported from `game.server.ts` for use throughout the app
3. **Progressive enhancement**: Forms work without JavaScript, use React Router's `Form` component and `action` functions
4. **Optimistic UI**: Score input clears immediately on submit before server response
5. **iOS considerations**: Uses `inputMode="numeric"` with +/- buttons instead of negative number input (iOS doesn't show minus key on number pad)
6. **Authorization**: All database queries include userId filtering to ensure users can only access their own data
7. **PWA-first design**: All features should be optimized for mobile use and work when installed as a PWA on iPhone home screen
8. **Keep framework usage minimal**: return plain values from loaders and actions, use framework wrappers only when needed (a status, headers, a redirect), and avoid deprecated ones

## Active Technologies

- TypeScript 5.x with React 18 + Remix 2.12.1 (Indie Stack), Tailwind CSS (003-mapping-table-redesign)
- N/A (UI-only change, no data model changes) (003-mapping-table-redesign)

- TypeScript 5.x (existing project stack) + React 18, Remix 2.12.1 (Indie Stack), Remix Router/Navigation (002-cryptogram-url-persistence)
- TypeScript 5.x (existing project stack) + React 18, Remix 2.12.1 (Indie Stack with SSR support) (002-cryptogram-url-persistence)

- TypeScript 5.x (existing project stack) + React 18, Remix 2.12.1 (Indie Stack), Tailwind CSS (001-cryptogram-aid)
- N/A (session-only, no database persistence) (001-cryptogram-aid)

## Recent Changes

- 001-cryptogram-aid: Added TypeScript 5.x (existing project stack) + React 18, Remix 2.12.1 (Indie Stack), Tailwind CSS
