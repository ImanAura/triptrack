// Written the old way on purpose: when app.js did not start, the phone's web engine is too old to read it.
if (!window.phoneBack) {
  document.getElementById("peopleList").innerHTML =
    '<p class="note">TripTrack needs a newer <b>Android System WebView</b>. Update it in the Play Store, ' +
    "then open TripTrack again.</p>";
  // phone.js did not run either: keep clear of the phone's bar at the top.
  if (window.AndroidPhone) document.body.style.paddingTop = parseInt(window.AndroidPhone.bars(), 10) + "px";
}
