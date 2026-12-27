# Put together from pieces

Michal, 2026-12-27: "won't those huge classes be a problem in a moment? We'll add features, and they will grow and grow". And then: "it isn't about the size but about it making sense. If a class is about movement, that movement comes from something, from who walks or from what they walk on, and that can surely be separated logically. It is to be modular, put together from pieces, rather than one large class."

- **A piece answers one question**, and what it says comes from one cause. Walking in the camp, for one: who walks (their room, their gait), what they get up from and go down to, what is in the way, which way leads round it, whose turn it is. Each is a piece of its own, and one small class puts them together.
- **What there may be more kinds of is a provider**, one of a list: getting out of a bed, up from the ground or off a ladder are three pieces of one kind, and a fourth is a new file and a line in the list, with nothing changed that walks.
- **A piece says what it needs** as an interface and is given it. So it can be tried alone, put together otherwise, or replaced. Two pieces that call each other all the time are one piece cut in half: look for another cut, by cause.
- Before adding to a class, ask which question the new thing answers. If it is another one than the class's, it is a new piece, however short the class still is.

**Size is only the alarm.** Lint, and with it CI, refuses a file of more than 300 lines of code (comments, blank lines and tests don't count), as such a file answers several questions. The few from before are listed with numbers of their own in `game/.oxlintrc.json`: never raise a number and never add a file there, but take it apart, and lower the number or take the line out.
