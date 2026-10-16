# Weapon orientation review · 2026-10-15

Accepted for RIGHT and LEFT: bow_attack, bow_aim_shoot, full_draw_shot,
draw_quiver, and the corrected axes_fantasy_2 in axe_block_low.

Reviewed in order: Rig Colors → Depth Review → Skeleton Review → Normal Art.
The token rig contains a head and chest, with floating equipment anchors; it
does not contain articulated arms or hands. The diagnostic sheets preserve
that anatomy. This review does not certify hand IK for a full-body rig.

The primary axe blade now faces outward; its rear spike faces inward. All
16 added axes, the original axe, eight added swords, original weapons and
two asymmetric cutting tools were inspected in both profiles. Hammer polls,
ornamental beaks and rear spikes were distinguished from the cutting blade.
The bow string is toward the character, the bow curve faces forward, the
arrow nock meets the string throughout the draw and the tip travels forward.
Mirroring preserves the fitted axe grip at x=±140 in the neutral pose.

Depth expectations: bow/equipped axe remain EQUIPMENT_FRONT. The arrow in
draw_quiver starts BODY_BACK and changes to EQUIPMENT_FRONT at 72%; shot
arrows are EQUIPMENT_FRONT. Skeleton review confirms unchanged head/chest
and equipment anchors, with mirrored trajectories and no added limbs.
Normal art review confirms both profiles, recovery and flight direction.

Evidence: weapons-both-profiles.png, bow-axe-detail.png; four bow clips each
have RIGHT/LEFT four-column sheets, diagnostic JSON, sprite PNG/JSON and
animated WebP. The affected axe review is in ../combat-v2/axe_block_low-*.
acceptance-{rig,depth,skeleton,normal}-{right,left}.png preserves each stage.

Automated coverage: chibiWeaponOrientation.test.ts checks source landmarks,
both world-space profiles, exact reflection of atlas pixels, continuous
nock/string alignment, projectile trajectory and migration of legacy arrow
tracks while preserving authored changes. CHIBI_VALIDATE_PACKAGE additionally
compares all 34 portable PNG/SVG crops against editor rendering, allowing an
average channel difference below 1/255 for crop-edge antialiasing. The combat
test checks every exported frame with all added swords/axes in both profiles.

Regression: 48 tests passed across ten relevant suites; package validation:
7 tests passed. Typecheck passed. Opt-in four-clip bow review and corrected
axe exports completed. The initial combined review exceeded its 120-second
test timeout; rerunning with a 300-second export timeout passed.

Production build passed; existing sourcemap and bundle-size warnings remain.
