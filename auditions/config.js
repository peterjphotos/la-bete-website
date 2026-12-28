/* Which Google script this page talks to.
 *
 *   live: the real Audition Control sheet's script (Deploy > Manage deployments > Web app URL).
 *         Blank until the switch-over, so the page shows sample data and saves nothing.
 *   test: the TEST copy of that sheet's script. Used when the address has ?env=test
 *         (for example .../auditions/?env=test), or when the page runs on this computer.
 * Leave an address blank to run that copy in demo mode (sample data, nothing saved).
 * Add ?demo=1 to any link to force demo mode.
 */
window.AUDITION_CONFIG = {
  live: { apiUrl: "" },
  test: { apiUrl: "" }
};
(function (c) {
  var test = new URLSearchParams(location.search).get("env") === "test" ||
             /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var pick = test ? c.test : c.live;
  c.apiUrl = pick.apiUrl;
  c.env = test ? "dev" : "live";
})(window.AUDITION_CONFIG);
