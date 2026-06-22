<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project: Math RPG

This is a Next.js TypeScript app for a kid-friendly math facts RPG. The first goal is a tiny playable MVP, not a large game engine.

## Working Rules

- Use TypeScript with strict, readable types.
- Prefer small React components and pure helper functions.
- Keep game logic separate from UI components.
- Avoid unnecessary dependencies.
- Do not add a database, auth, backend API, or server state unless explicitly requested.
- Store progress in `localStorage` only when it is needed.
- Keep accessibility reasonable: labels, keyboard-friendly controls, readable contrast, and clear status text.
- Do not introduce large architecture until the app has enough complexity to need it.
- Follow the existing project style and file layout.
- Read the relevant Next.js guide in `node_modules/next/dist/docs/` before changing Next.js-specific code.

## MVP Scope

Build toward a small playable loop:

- One hero and one monster on screen.
- Multiplication facts only.
- Correct answer deals damage.
- Wrong answer misses.
- Monster attacks after each answer.
- Winning advances to a slightly harder monster.
- Losing allows restart.
- Show hero HP, monster HP, current question, answer input, result text, and basic XP/level.

## Suggested Structure

- Put pure game rules, state transitions, question generation, and leveling helpers outside UI components.
- Keep React components focused on rendering and user interaction.
- Use simple data shapes for hero, monster, questions, combat results, and progress.
- Prefer deterministic helpers that are easy to test.

## Quality Checks

After changes, run the available checks when relevant:

- `npm run lint`
- `npm run build`

In the final response, explain what changed and what should be tested manually.
