# Contributing

How to add a feature to Akontaa the right way.

## The loop

1. **Work it by hand first.** Pick an example from a tutorial set or past paper and write down the answer.
2. **Write the test.** Add it to `tests/`, with a comment saying where the hand answer came from. Run `pytest` and watch it fail.
3. **Write the maths.** Add a function in `py/akonta/<engine>/` that returns a `Result` with an answer, a label and its working steps. No web code in this folder.
4. **Make it pass.** Run `pytest` until everything is green.
5. **Connect the screen.** Add it to the screen that needs it, using components from the [design system](docs/DESIGN_SYSTEM.md).
6. **Try it on a phone.** Check it at 360 px wide, in light and dark.
7. **Record it.** Add a line to `CHANGELOG.md`, and tick the feature in [the product doc](docs/PRODUCT.md).

## Code style

- Names say what they hold: `principal`, `annual_rate`, not `p`, `r`.
- One job per function.
- Round money only at the end, to 2 decimal places.
- A short comment wherever a maths step isn't obvious, naming the formula.
- Type hints on every public function.

## Commits

Small commits, each with a message that says what changed:

```text
finance: add instalment plan
solvers: stop bisection at the stated tolerance
docs: explain the Result contract
```

Use one branch per feature (`feature/offer-checker`) and merge into `main` only when the tests pass.

## Coursework rule

Graded quizzes, tests and exams are always done alone. This project is for practice and portfolio only.
