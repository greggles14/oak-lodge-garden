// Camera originals stay in the archive. Use the same WebP naming rule as
// generate-thumbnails.py for every JPEG, including new ones.
window.OAK.displayFor = src => /\.jpe?g$/i.test(src)
  ? window.OAK.thumbnailFor(src).replace("images/thumbs/", "images/display/")
  : src;

// These camera files decode successfully but contain only black pixels.
// Retain the records and filenames for replacement from the original archive.
const blankFrames = new Set([
  "images/jul-2026/rose-the-generous-gardener.jpeg",
  "images/jul-2026/rose-the-pilgrim.jpeg",
  "images/jul-2026/front-bed-4-roses.jpeg",
  "images/jul-2026/lobelia-starship-scarlet-pot.jpeg",
  "images/jul-2026/lobelia-starship-scarlet-close.jpeg"
]);
function availableAlbums(albums) {
  return albums.map(album => ({...album, photos:album.photos.filter(photo => !blankFrames.has(photo.src))}))
    .filter(album => album.photos.length);
}
function plantPortrait(plant) {
  const dated = availableAlbums(window.OAK.PLANT_PHOTOS_BY_ID[plant.id] || []);
  return dated[0]?.photos[0]?.src || plant.photos?.find(src => !blankFrames.has(src));
}
