// Builds the game cards on the home page from the GAMES list in games.js.
(function () {
  const grid = document.getElementById("game-grid");

  // A few cheerful colours that the tags cycle through.
  const tagColors = ["pink", "blue", "yellow", "green", "purple"];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  GAMES.forEach(function (game) {
    const url = "games/" + game.folder + "/index.html";

    const card = el("article", "game-card");

    const thumbLink = el("a", "thumb");
    thumbLink.href = url;
    thumbLink.setAttribute("aria-label", "Play " + game.title);
    const img = el("img");
    img.src = game.thumbnail;
    img.alt = game.title + " thumbnail";
    img.loading = "lazy";
    thumbLink.appendChild(img);

    const body = el("div", "card-body");
    body.appendChild(el("h3", "card-title", game.title));
    body.appendChild(el("p", "card-desc", game.description));

    const tags = el("ul", "tags");
    (game.tags || []).forEach(function (t, i) {
      tags.appendChild(el("li", "tag tag-" + tagColors[i % tagColors.length], t));
    });
    body.appendChild(tags);

    const play = el("a", "play-btn", "▶ Play");
    play.href = url;
    body.appendChild(play);

    card.appendChild(thumbLink);
    card.appendChild(body);
    grid.appendChild(card);
  });

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
