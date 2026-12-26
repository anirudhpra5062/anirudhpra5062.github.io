// Builds the home page from the GAMES list in games.js:
// the featured game gets a big card at the top, the rest go in the grid below.
(function () {
  const featuredBox = document.getElementById("featured");
  const grid = document.getElementById("game-grid");

  // A few cheerful colours that the tags cycle through.
  const tagColors = ["pink", "blue", "yellow", "green", "purple"];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function card(game, big) {
    const url = "games/" + game.folder + "/index.html";
    const soon = game.status === "coming-soon";
    const c = el("article", "game-card" + (big ? " featured-card" : "") + (soon ? " soon" : ""));

    // Thumbnail: a link for playable games, a plain picture for coming-soon ones.
    const thumb = el(soon ? "div" : "a", "thumb");
    if (!soon) {
      thumb.href = url;
      thumb.setAttribute("aria-label", "Play " + game.title);
    }
    const img = el("img");
    img.src = game.thumbnail;
    img.alt = game.title + " thumbnail";
    if (!big) img.loading = "lazy";
    thumb.appendChild(img);
    if (soon) thumb.appendChild(el("span", "ribbon", "Coming soon"));

    const body = el("div", "card-body");
    if (big) body.appendChild(el("span", "kicker", "★ Featured game"));
    body.appendChild(el(big ? "h2" : "h3", "card-title", game.title));
    body.appendChild(el("p", "card-desc", game.description));

    const tags = el("ul", "tags");
    (game.tags || []).forEach(function (t, i) {
      tags.appendChild(el("li", "tag tag-" + tagColors[i % tagColors.length], t));
    });
    body.appendChild(tags);

    if (soon) {
      const badge = el("span", "soon-badge", "🛠 In development");
      badge.setAttribute("aria-disabled", "true");
      body.appendChild(badge);
    } else {
      const play = el("a", "play-btn" + (big ? " play-big" : ""), "▶ Play now");
      play.href = url;
      body.appendChild(play);
    }

    c.appendChild(thumb);
    c.appendChild(body);
    return c;
  }

  const featured = GAMES.find(function (g) { return g.featured; });
  if (featured && featuredBox) featuredBox.appendChild(card(featured, true));
  GAMES.forEach(function (g) {
    if (g !== featured) grid.appendChild(card(g, false));
  });
  // Hide the "More games" heading if there is nothing else to show.
  if (!grid.children.length) document.getElementById("more").hidden = true;

  // How far along the shared lore journal is.
  const count = document.getElementById("uni-count");
  if (count && window.UNI) {
    const n = Object.keys(UNI.sync().pages).length, all = UNI.PAGES.length;
    if (n) count.textContent = n === all ? "Journal complete" : n + " of " + all + " pages found";
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
