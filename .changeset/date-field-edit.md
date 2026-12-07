---
'firstly': patch
---

fix(FF_DateInput): editing one part of a written day no longer shifts digits into the next part (`07/12/2026`, two backspaces gave `12/20/26`; a digit typed after the `7` saved year 1220). Typing in a full part starts it over, Backspace/Delete step over a separator. New `editDayField` in `firstly/formats`.
