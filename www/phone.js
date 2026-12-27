// The phone around the page (MainActivity.kt): it keeps the trip in a file of its own, makes the PDF,
// and has a Back button. In a browser, for trying things out, the page uses what a browser has.
(function () {
  "use strict";
  const KEY = "tourBudget.v1";
  const android = window.AndroidPhone;

  window.Phone = {
    load() {
      return android ? android.load() : localStorage.getItem(KEY);
    },
    save(text) {
      if (android) android.save(text);
      else localStorage.setItem(KEY, text);
    },
    pdf() {
      if (android) android.pdf();
      else window.print();
    },
    /** Whether Back has something to close here. If not, Back leaves the app as everywhere else. */
    backCloses(yes) {
      android?.backCloses(yes);
    },
  };

  /** The page is drawn under the phone's bars, and keeps its content clear of them. In CSS pixels. */
  window.phoneBars = (...sides) =>
    ["top", "right", "bottom", "left"].forEach((side, i) =>
      document.documentElement.style.setProperty("--" + side, (sides[i] || 0) + "px"),
    );
  if (android) window.phoneBars(...android.bars().split(" ").map(Number));
})();
