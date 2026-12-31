# Put together from pieces

Michal, 2026-12-27: "It isn't about the size but about it making sense. If a class is about movement, that movement comes from something, from who walks or from what they walk on, and that can surely be separated logically. It is to be modular, put together from pieces, rather than one large class."

- **A piece answers one question**, and what it says comes from one cause. Before adding to a class, ask which question the new thing answers: if it is another one than the class's, it is a new piece, however short the class still is.
- **What there may be more kinds of is a provider**, one of a list: a new kind is a new file and a line there.
- **A piece says what it needs** as an interface and is given it. Two pieces that call each other all the time are one piece cut in half: look for another cut, by cause.

**Size is only the alarm.** Lint refuses a file of more than 300 lines of code, as such a file answers several questions. Never raise that number or make an exception in `game/.oxlintrc.json`: take the file apart.
