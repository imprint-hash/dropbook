# Design direction

**Dropbook** is the dispatcher's **logbook**: the spiral-top, carbon-copy book every Lagos delivery office already keeps on the counter.

| Decision | Choice |
| --- | --- |
| Material | Ruled paper pages in a bottle-green cloth cover, a red margin line, ballpoint-blue ink, rubber stamps, a highlighter |
| Composition | One page at a time; dense ledger rows under a big handwritten-feeling heading |
| Structure | Ledger and receipt book: ruled lines, margin, stamped status |
| Feeling | Tactile and handled: tapping turns the page up, like flipping a top-bound logbook |

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| cover | `#12372a` | Book cover, page background behind the phone |
| paper | `#fbf8ef` | The page |
| rule | `#c9d8ee` | Ruled lines |
| margin | `#e5484d` | Margin line, alerts (late, short) |
| ink | `#1b2a6b` | Text, borders |
| pen | `#2346d1` | Money, main buttons |
| stamp | `#1f8a4c` | Done, paid |
| mark | `#ffe066` | Highlighter behind key labels |

## Type

- **Archivo Black**: page titles and big numbers
- **Space Grotesk**: body
- **Caveat**: handwritten dispatcher notes

## Motion

- Tapping anything that opens a new screen flips the current page up and over the spiral, revealing the next page as it streams in.
- Stamps (PAID) land with a short press.
