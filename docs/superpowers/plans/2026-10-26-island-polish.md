# Island objects and bottom sheets

**Goal:** Refine the existing low-poly island and use near-full-height, coherent coastal game sheets.
**Architecture:** Keep the existing Three.js scene, character rig and native dialogs. Reuse original content and navigation context; do not change APIs or persisted data.
**Approved direction:** User approved development of the proposed refined low-poly direction, cream/sea-blue sheets and a single contextual back/close control.

## Implementation
- [ ] Enhance cabin, aquarium and fish, journal, toolbox, map, pier/boat, planting, beach props and gulls with deterministic low-poly detail. Keep collision footprints and animation interfaces.
- [ ] Enhance authored character accessories and rebuild the original GLB with Idle/Walk clips intact.
- [ ] Replace duplicate popup header controls with one contextual action; nested navigation returns, root closes. Preserve busy guards and native focus management.
- [ ] Style all dialogs with consistent coastal colors. Main and catch sheets occupy 94dvh, leave a visible top gap, and slide in from bottom. Confirm/loading retain compact content in bottom sheets.
- [ ] Test root/deep navigation, busy state, save completion, character rig, resource cleanup and mobile sizing. Run full tests and production build. Inspect hidden browser if available.

## Review focus
Nested form top-layer order; save completion while busy; browser safe-area and short viewports; reduced-motion; geometry/material disposal and model size. No visible preview. No live AI generation or production data mutation required for visual changes.
