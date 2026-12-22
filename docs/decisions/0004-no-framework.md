# 4. Plain HTML, CSS and JavaScript, no framework

- **Status:** Accepted
- **Date:** 22 December 2026

## Context

The front end must be ready in about two weeks, and the owner is new to web development. React and similar frameworks add a build step, many tools and a lot to learn at once.

## Decision

Use plain HTML pages, two CSS files built from the design system, and two small JavaScript files. No build step: what is in the repository is exactly what the browser receives.

## Consequences

- Anyone can read the front end top to bottom in an afternoon.
- No `npm install`, no bundler, nothing to break between machines.
- If the site grows much bigger, moving to a framework is a later, separate decision.
