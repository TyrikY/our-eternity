/* ==========================================================
   Our Eternity: personal settings
   Edit this file to make the site yours. Because it lives in the
   repository, everything here is the same on every phone and computer.
   ========================================================== */

window.Eternity = window.Eternity || {};

window.Eternity.config = {
  // The two names shown in the title.
  names: ['Tyrik', 'Mariah'],

  // The day you became a couple, as YYYY-MM-DD (leave '' to hide the counter).
  // Example: '2025-02-14'
  startDate: '2025-10-16',

  // The line under your names.
  tagline: 'Out of every place we could spend forever, I choose wherever you are.',

  // Optional default music for both of you. Paste a Spotify, YouTube,
  // Apple Music or SoundCloud link. Leave '' to choose it on the site.
  // Example: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'
  playlistUrl: 'https://open.spotify.com/playlist/2Xve0LsJboUZGFy8jWrLHz?si=200d60aaf1c74189',

  // Photos that live in the repository (the "photos" folder). These show up
  // for both of you on every device. Photos added on the website itself are
  // saved in that browser only; use "Download backup" in settings to move them.
  // Format: { src: 'photos/our-first-date.jpg', caption: 'Our first date', date: '2025-02-14' }
  seedPhotos: [
    // { src: 'photos/our-first-date.jpg', caption: 'Our first date', date: '2025-02-14' },
  ],

  // Starter content, used the first time the site opens in a browser.
  seedMovies: [],
  seedPlaces: [],
  seedIdeas: [
    { kind: 'date', text: 'Sunset picnic with a playlist we make together', done: false },
    { kind: 'date', text: 'Stargazing somewhere far from the city lights', done: false },
    { kind: 'date', text: 'Cook a dish from a country neither of us has visited', done: false },
    { kind: 'date', text: 'Recreate our very first date', done: false },
    { kind: 'movie', text: 'Eternity', done: false },
    { kind: 'movie', text: 'About Time', done: false },
    { kind: 'movie', text: 'Past Lives', done: false }
  ]
};
