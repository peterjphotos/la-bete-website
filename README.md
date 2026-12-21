# La Bête Productions website (draft)

Draft of the new La Bête Productions, Inc. website. Plain HTML and CSS, no build step needed to view it.

- `build.py` generates the six pages (`index`, `season`, `past`, `support`, `about`, `visit`) from one place. Edit it, then run `python3 build.py` to rewrite the HTML files.
- `style.css` is shared by every page. Show art and logos are in `images/` (always the original broken-paw logo).
- Branches: `main` is what GitHub Pages serves for preview; new work goes on `dev` first.
- Not yet connected to labeteproductions.com. That waits for Peter's go-ahead.

## Adding an event to the show calendar

The calendar page reads `events.csv`, one line per performance or event. To add one, add a line on GitHub (open `events.csv`, click the pencil, add the line, commit). The calendar updates by itself in a minute or two; nothing else needs rebuilding.

```
date,time,title,label,tickets,color
2027-04-10,7:00 PM,Spring Cabaret,Cabaret,https://cur8.com/40750/project/NNNNNN,#6b4a8c
```

- **date:** year-month-day, like 2027-04-10.
- **time:** like 7:30 PM or 2:00 PM.
- **title:** the full name, shown when someone taps the date and in the color key.
- **label:** a short name for the little tag on the calendar square (optional; uses the title if blank).
- **tickets:** the ticket page link (optional; leave blank for a free event and no Tickets button shows).
- **color:** a hex color for the tag (optional). Use the same color on every line of one show.
