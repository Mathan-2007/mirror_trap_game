# Mirror Trap — Adsterra update

Based on the current GitHub App.tsx (blob 096f4d3fef7f30a6b52c20514c06337f74d07a55). Extract into your current project root, not into a new nested folder. Back up/commit local changes before extracting. If App.tsx has been edited since this version, merge the import and <PartnerAds/> after </main> instead of overwriting.

```sh
node apply-adsterra.mjs
npm test
npm run build
git add src/App.tsx src/PartnerAds.tsx src/partner-ads.css public/partner-ads public/privacy.html server/http.mjs apply-adsterra.mjs ADSTERra-UPDATE.md
git commit -m "Add responsive opt-in Adsterra banners"
git push origin main
```

Check Render deployment logs. On https://mirror-trap.onrender.com, scroll below game controls and choose Allow partner ads. Desktop (780px+) requests the 728x90 and 4:1 native unit; smaller screens request the 320x50 unit. Ads are disabled in dev mode and on localhost/other hosts; change the explicit production hostname if you add a custom domain. No timer or forced ad refresh, popunder code, or smartlink code. Changing the viewport across the breakpoint changes the placement. The separate frames deliberately cannot access same-origin storage. If the network does not support the sandboxed placement or blocks it, contact Adsterra for a supported isolated integration; do not remove isolation or loosen the application's security headers. Live ad serving has not been tested, and blank ads may also be caused by fill, blocking, or regional availability. Native slot height is initially 220px and needs visual verification against the provider's actual creative size.

Player choice is an additional Adsterra opt-in only, not a certified consent management platform. Configure applicable legal consent/Google Privacy & messaging separately before serving ads to relevant regions. Exclude the ad region and gameplay controls in Google Auto ads settings; consider leaving Google Auto ads disabled during review. Review the privacy notice and ad categories. Do not click your own ads or manufacture impressions. Use genuine visitor reports in Adsterra to confirm serving. No changes to DB, game engine or AdSense script.
