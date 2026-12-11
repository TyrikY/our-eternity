# Our Eternity

A little website for the two of us: a slideshow of our life together, the movies we've watched, the places we've been, and ideas for what's next, with our own music playing along.

Plain HTML, CSS and JavaScript. No build step, no dependencies, nothing to install.

## Put it online with GitHub Pages

1. Create a new repository on GitHub (it can be private if your plan allows Pages on private repos, otherwise public).
2. Upload **everything inside this folder** so that `index.html` sits at the top level of the repository, next to the `css`, `js` and `photos` folders.
3. In the repository go to **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then **Save**.
4. After a minute your site is live at `https://<your-username>.github.io/<repository-name>/`.

> Keep the folder and file names exactly as they are, all lowercase. GitHub Pages is case-sensitive, so `JS/App.js` would not be found.

## Make it yours (do this first)

Open `js/config.js` and set:

- `names`: your two names
- `startDate`: the day you became a couple, like `'2025-02-14'` (this powers the day counter)
- `tagline`: the line under your names
- `playlistUrl`: optional default music for both of you

You can also change names, date and tagline from the slider icon in the top right of the site, but those are saved only in the browser you use. Setting them in `config.js` makes them the same on every phone and computer.

## Photos

There are two ways to add photos, and the difference matters:

| | Where it's stored | Seen on other devices? |
|---|---|---|
| **Add photos** button on the site | That browser on that device | No, unless you use a backup (below) |
| Photos in the repo's `photos/` folder | The GitHub repository | Yes, for everyone who opens the site |

To add a photo permanently for both of you:

1. Put the image in the `photos` folder (JPG or PNG, ideally under about 1 MB; resize big ones first).
2. Add a line to `seedPhotos` in `js/config.js`:

```js
{ src: 'photos/our-first-date.jpg', caption: 'Our first date', date: '2025-02-14' },
```

Photos added with the button are shrunk automatically so many of them fit, and they stay after you refresh or close the browser. Slides appear in date order.

### Moving everything between devices

Open the slider icon in the top right and use **Download backup** to save one file with all photos, movies, places and ideas. On another device, use **Restore backup**. Restoring merges with what's already there and never deletes anything. Download a backup now and then; it's your safety copy.

## Music

Tap **Our song** (bottom right), paste a link, and press **Load**. Supported:

- Spotify (songs, albums, playlists, podcasts)
- YouTube and YouTube Music
- Apple Music
- SoundCloud

The player stays loaded while you move between tabs, so the music keeps playing. Spotify only plays full songs if you're logged in to Spotify in that browser; otherwise you'll hear previews. Use the full `open.spotify.com` link (short `spotify.link` links can't be embedded).

The link you choose is remembered in that browser. To give both of you the same default, put it in `playlistUrl` in `js/config.js`.

## Movies, places and ideas

- **Movies**: title, date, star rating, a memory. Searchable.
- **Places**: name, date, a note, plus a "View on map" link.
- **Next up**: date ideas and movies to watch. Tick off a date idea when you've done it; tick a movie and it moves to your watched list. **Surprise us** picks one at random.

Starter ideas come from `seedIdeas` in `config.js`. Edit or clear them there, or delete them on the site. These starters only apply the first time the site opens in a browser.

## Files

```
index.html          the page (all four tabs, the music player, the pop-ups)
css/style.css       all of the styling
js/config.js        your names, date, music, repo photos, starter ideas
js/util.js          small shared helpers
js/storage.js       saving (photos in IndexedDB, lists in localStorage), backup
js/slideshow.js     the arched slideshow, adding / editing / removing photos
js/lists.js         movies, places, and ideas
js/music.js         the music player
js/app.js           tabs, day counter, settings, start-up
photos/             your own photos go here
.nojekyll           tells GitHub Pages to serve the files as they are
```

The scripts load in the order shown in `index.html`. Each one hangs its code off a shared `window.Eternity` object, which is why they also work when you double-click `index.html` to open it locally.

## Good to know

- Everything is saved in the visitor's own browser, so it works without any server. Clearing site data or using a private window will erase photos added through the website. Keep a backup, and put the photos you treasure in the `photos` folder.
- The site loads two fonts from Google Fonts. Offline, it falls back to similar system fonts.
