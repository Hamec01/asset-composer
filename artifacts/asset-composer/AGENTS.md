# Planned asset work for 2026-10-16

When continuing the next asset batch, read ../../docs/PLAN-2026-10-16.ru.md
and ../../docs/PLANETKI_VISUAL_ASSETS_SPEC.ru.md first. The source is preserved
at ../../docs/requirements/2026-10-15-planetki-visual-assets-source.txt.
The user's later instruction overrides its four-direction requirement:
produce RIGHT and LEFT only. Verify source claims about game readiness/tests;
do not treat them as confirmed. Preserve current style and unique animations.
This is a saved plan, not authorization to start a background scheduled run.

# Approved beard fits

Preserve the user-approved per-skull references in docs/chibi-beard-fit.md and
src/data/chibiBeardFits.ts; never collapse both jaw-beard fits into one.
Run chibiBeardFit.test.ts, chibiFace.test.ts, chibiTokenPack.test.ts and inspect
RIGHT/LEFT sheets with CHIBI_BEARD_REVIEW=1. Auto fitting follows head changes;
explicit manual fitting must survive save/load and export.

# Animation review

For every new or changed combat animation, follow the mandatory acceptance
workflow in `docs/animation-xray.md`: Rig Colors → Depth Review → Skeleton
Review → Normal Art Review → Accept, for both RIGHT and LEFT.

Use the shared `buildAnimationReview` generator. Provide both review sheets and
the diagnostic JSON as evidence. Passing geometry tests alone is insufficient.
Do not change rig anatomy inside the diagnostic presentation or infer expected
depth from screen coordinates. Keep anatomical L/R colors constant.

Run the relevant IK, depth and export regression tests, typecheck and build.
Review artifacts are generated on request; normal tests should not write them.

# Chibi headgear acceptance

For every new or changed chibi headgear asset, fit, or face mask, run
`chibiHeadgearFit.test.ts`, `chibiFace.test.ts`, and `chibiTokenPack.test.ts`.
Export with `CHIBI_HEADGEAR_REVIEW=1`, inspect all four skull shapes in RIGHT and
LEFT, and inspect the large detail sheet before accepting. The hood and wizard
hat must leave both eyes and the mouth unobstructed in the pixel-alpha test.
Forehead and cheeks must remain opaque under open headgear. Atlas indices from
unrelated sheets must never select the same mask. Preserve custom overrides and
use the skull scaling from the shared evaluation pipeline. Geometry checks do
not replace the rendered art review.

# Chibi weapon orientation acceptance

For changes to weapon art orientation, run `chibiWeaponOrientation.test.ts` and
`chibiWeaponCombat.test.ts`. Maintain explicit source landmarks for the primary
blade, grip, bow string and arrow nock. Inspect every asymmetric weapon in both
profiles; rear spikes, hammer polls and ornaments are not the primary blade.
Preserve the grip when mirroring art. Export with `CHIBI_ORIENTATION_REVIEW=1`,
review both directions using the animation workflow above, then package and run
with `CHIBI_VALIDATE_PACKAGE=1` to compare PNG/SVG pixels against editor content.

# Existing art style is mandatory

The user reiterated on 2026-10-16: compare every new asset with the existing
painted chibi, trees and buildings. Use settlement-buildings-v1/tannery.png
and current weapon modules as references. Review side by side at final size.
Native SVG experiments may remain editable drafts; do not accept simplified
flat vectors as matching the established painted texture. See metallurgy-v1/
README.ru.md and style-comparison.png for the first batch and outstanding work.
