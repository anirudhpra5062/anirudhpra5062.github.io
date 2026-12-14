/*
  Adds a small "← Back to games" button to the top-left corner of a game page.

  To use it in ANY game, add this one line just before </body> in the game's index.html:

      <script src="../../back-button.js"></script>

  It sits in the top-left corner. If that covers part of your game, pick another corner:

      <script src="../../back-button.js" data-corner="bottom-right"></script>

  (top-left, top-right, bottom-left or bottom-right)

  It styles itself, so it works no matter what CSS your game uses.
  It sits in its own little box and doesn't block clicks anywhere else on the game.
*/
(function () {
  var me = document.currentScript;
  var corner = ((me && me.getAttribute("data-corner")) || "top-left").split("-");
  var vert = corner[0] === "bottom" ? "bottom" : "top";
  var horiz = corner[1] === "right" ? "right" : "left";

  function addButton() {
    if (document.getElementById("site-back-btn")) return;

    var a = document.createElement("a");
    a.id = "site-back-btn";
    a.href = "../../index.html";
    a.textContent = "← Back to games";
    a.setAttribute("aria-label", "Back to the games list");

    var s = a.style;
    s.position = "fixed";
    s[vert] = "max(10px, env(safe-area-inset-" + vert + "))";
    s[horiz] = "max(10px, env(safe-area-inset-" + horiz + "))";
    s.zIndex = "2147483647";
    s.padding = "6px 12px";
    s.borderRadius = "999px";
    s.background = "rgba(20, 16, 40, 0.55)";
    s.color = "#fff";
    s.font = "700 13px/1.2 ui-rounded, system-ui, -apple-system, 'Segoe UI', sans-serif";
    s.textDecoration = "none";
    s.border = "2px solid rgba(255, 255, 255, 0.35)";
    s.backdropFilter = "blur(4px)";
    s.webkitBackdropFilter = "blur(4px)";
    s.opacity = "0.7";
    s.transition = "opacity 0.15s ease";
    s.userSelect = "none";
    s.webkitUserSelect = "none";

    a.addEventListener("mouseenter", function () { s.opacity = "1"; });
    a.addEventListener("mouseleave", function () { s.opacity = "0.7"; });
    // Stop clicks/taps on the button from also reaching the game underneath.
    ["mousedown", "pointerdown", "touchstart"].forEach(function (evt) {
      a.addEventListener(evt, function (e) { e.stopPropagation(); }, { passive: true });
    });

    document.body.appendChild(a);
  }

  if (document.body) addButton();
  else document.addEventListener("DOMContentLoaded", addButton);
})();
