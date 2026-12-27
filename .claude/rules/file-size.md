# No file grows without end

Michal, 2026-12-27: "won't those huge classes be a problem in a moment? We'll add features, and they will grow and grow". So lint, and with it CI, refuses a file of more than 300 lines of code; comments, blank lines and tests don't count.

- A file near the limit does more than one job: give the job you are adding to, or the one you bring, a file and a class of its own that says what it needs (its host) as an interface, as the parts of `admin/editor/view/` and `presentation/camp/babylon/view/` do. Cutting a class in two halves that call each other all the time is no split.
- The few larger files from before are listed with numbers of their own in `game/.oxlintrc.json`. Never raise a number and never add a file there: split it, and lower the number or take the line out.
