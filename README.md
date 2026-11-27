# Freelance Time Tracker

A small browser page for tracking the time you spend on client work. Start a timer when you begin, stop it when you're done, and see the hours for each project. It is for freelancers who bill by the hour, or who want to know whether a fixed-price project is paying off.

There is nothing to install and no account to create. The project is free and open-source under the [MIT License](LICENSE).

![Freelance Time Tracker with fictional demo data](docs/screenshot.png)

## Example

You start work on Demo: Lantern Books' online store. You type the project name, click **Start timer**, and get on with it. Close the tab if you like: the timer keeps running. When you stop, the entry appears under the project with its duration. You forgot to time this morning's call, so you open **Add time manually** and enter 9:00 to 10:30. At the end of the month, choose **This month** and click **Export CSV** to send your hours with the invoice.

## What it does

- Start and stop a timer for a project, with an optional description. It survives closing the tab or restarting the browser.
- Add time by hand with a date, start, and end. Edit or delete any entry.
- Time grouped by project, with hours:minutes and decimal hours, for this week, this month, or all time.
- Totals for today, this week (from Monday), and this month.
- Project names are suggested as you type, so the same project isn't spelled two ways.
- Export the current view to CSV: project, description, date, start, end, decimal hours, and duration.
- Undo the last delete or demo load.

## Run it

You need a current desktop or mobile browser. You do not need an internet connection after downloading.

1. On the GitHub page, click **Code**, then **Download ZIP**.
2. Unzip the file and put the folder somewhere permanent, such as Documents.
3. Double-click `index.html`.

If you use Git:

```bash
git clone https://github.com/haitamyoyo830-cpu/freelance-time-tracker.git
```

Then open `index.html` in the new folder.

To serve it instead, for example on a local network or to use the sample file button:

```bash
python3 -m http.server
```

Then open http://localhost:8000. 

## Try the demo data

Click **Load demo**. It loads a few days of time for three fictional projects. Click **Undo** straight after to go back to your own entries.

## Where your data lives

Entries are saved in your browser's local storage, on your device, in plain text. The page makes no network requests.

## Limitations

- One person, one browser. There is no sync or sharing.
- One timer at a time.
- Manual entries can't cross midnight. Split late work into two entries.
- No invoicing or rates. Export the CSV and use it in your invoice.
- Clearing browser data deletes your entries. Export regularly.

## Change it

It is plain HTML, CSS, and JavaScript with no build step and no dependencies. Edit a file and reload the page.

- `core.js`: durations, date ranges, grouping, validation, and the CSV format
- `app.js`: the timer, entries, the project list, and export
- `demo-data.js`: the fictional demo entries
- `styles.css`: colors and layout

The optional tests need [Node.js](https://nodejs.org) 20 or newer. From the project folder:

```bash
node --test
```

## Release notes

### 2026-11-27

- First release: start/stop timer, manual entries, editing, project groups with weekly and monthly totals, CSV export, demo data, and tests.

## License

Free and open-source under the [MIT License](LICENSE). You can use it for your own business, change it, and share it.
