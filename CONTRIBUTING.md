# Contributing to Baipix

Thanks for your interest! Here is how to get productive quickly.

## Setup

```bash
npm install
npm run dev
```

Before opening a pull request, make sure everything passes:

```bash
npm run verify
```

It runs the same checks as the CI, except the Playwright E2E tests: the editor
and E2E typechecks, ESLint, the Prettier format check, the unit tests, and the
editor and website production builds. The CI runs those, and the E2E tests, on
every pull request.

To see which parts of the source code are covered by tests and identify gaps, use `npm run coverage`.

## End-to-end tests

Playwright tests live in `e2e/playwright/`.

Run the E2E tests when changing behavior covered by an existing Playwright spec.

Install Chromium once:

```bash
npx playwright install chromium
```

Run the E2E tests:

```bash
npm run e2e
```

Run them interactively:

```bash
npm run e2e:watch
```

The Playwright config starts the local Vite server automatically. Test reports are written to `e2e/playwright-report/`, and failed test artifacts to `e2e/test-results/`.

## Picking something to work on

Ideas and bugs are tracked in [issues](https://github.com/baipix/baipix/issues). The ones labeled `good first issue` are small and a good way to start. Leave a comment on the issue when you pick it up, so two people don't end up doing the same thing.

Put `Closes #123` in your commit message or pull request description: the issue closes on its own when the change lands.

## Ground rules

- **The engine stays pure.** Nothing in `src/engine` may touch the DOM, `window` or React. This keeps it testable and reusable. Browser-specific code goes in `src/io` or `src/ui`.
- **The UI talks to the engine only through `Editor`.** Components read state with `useEditorState(selector)` and call editor methods. They never mutate documents directly.
- **Every visible string is translated.** Add the key to `src/i18n/en.ts`, then to every other language in `src/i18n/` (TypeScript will fail if one misses a key). If you can't translate it, put the English text: a native speaker will fix it later.
- **Test engine changes.** Tests live in `tests/`, next to the feature they cover.
- Code is formatted with Prettier (`npm run format`), .astro files included. CI runs `npm run format:check`.
- Add a line to `CHANGELOG.md`, under _Unreleased_, for anything people will notice.
- Interface colors come from the tokens in `src/ui/styles/tokens.css`, written once as `light-dark(light, dark)`. Add a token there rather than a color in a component or in `app.css`. The canvas reads the same tokens through `readTheme()`.
- Follow the design system for anything in the interface: [DESIGN.md](DESIGN.md) sums up the rules, and the design system page (`npm run dev`, then `/design.html`) shows every token and component.
- Changed how the editor looks? Run `npm run screenshots` (it needs Google Chrome): it takes the screenshots of the website and the README again from the current interface, in dark and light. Commit them with your change.

## Code conventions

Prettier, ESLint and TypeScript handle the form. For the rest:

Code is read more often than it's written, so write it for the next person who opens the file.

- **One job per function.** When a function does several things in a row, give each step its own small function with a name that says what it does. A piece that computes something on its own (what to save, which board to open) is pure when possible, and tested when it lives in `src/engine` or `src/storage`.
- **Show the steps.** Leave a blank line between the steps of a function, so its outline shows at a glance.
- **Braces on blocks that span several lines.** A one-line `if (!doc) return;` is fine; a loop or an `if` whose body goes onto the next lines gets braces, nested loops included.
- **Early returns** rather than nested conditions.
- **No chained ternaries.** One `a ? b : c` is fine; for more cases, use `if`/`else`, early returns or a lookup object.
- **Keep the JSX about the layout.** An event handler or a condition that takes more than a line becomes a named function above the `return`.
- **One effect per lifecycle.** Timers, listeners and their cleanup that start and stop together stay in the same effect.
- **No magic numbers.** Delays, sizes and limits get a named constant at the top of the file (`SAVE_DEBOUNCE_MS`).
- **Names say the intent**, and **comments say why**, not what: short full sentences, only where the code can't say it itself.
- **CSS:** a blank line between rules.
- **Follow the code around you** for everything else. Some older files don't follow these rules yet: new code does, and refactors that bring old code in line are welcome, as their own pull requests.
- **One change per pull request**: one fix, one feature or one refactor. A refactor doesn't change behavior.

## Adding a tool

1. Create `src/engine/tools/myTool.ts` exporting a `Tool` (see `pencil.ts` for a freehand tool, `shapes.ts` for a previewed shape).
2. Add its id to `ToolId` in `src/engine/tools/types.ts` and register it in `src/engine/tools/index.ts`.
3. Add its icon, label and shortcut in `src/ui/tools.ts`, and its options in `src/ui/components/ToolOptionsBar.tsx` if it has any (they show in the bar above the toolbar).
4. Add the label and hint to the dictionaries in `src/i18n/`.
5. Write a test in `tests/editor.test.ts` that draws with it.

## Adding a language

1. Copy `src/i18n/fr.ts` to `src/i18n/xx.ts` and translate every value.
2. Register it in `src/i18n/index.ts` (`Locale`, `dictionaries` and `LOCALES`).
3. Add it to the dictionaries in `tests/i18n.test.ts`, so the test checks it keeps every placeholder (`{count}`…).

Baipix opens in the browser's language when it has it, so a new language reaches its speakers right away. Open translation issues are listed under [issues](https://github.com/baipix/baipix/issues?q=is%3Aissue+is%3Aopen+translation).

## Reporting bugs

Open an issue with the steps to reproduce, what you expected, and your browser. A `.baipix` file of the drawing helps a lot (main menu → Download as .baipix).
