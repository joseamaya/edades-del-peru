# Home scene provenance

The backdrops of the landing and the main menu, one per campaign. They are captures of the running game, used only as
presentation: **not** historical photographs or reconstruction claims.

| File | Mission | Scene |
| --- | --- | --- |
| `preinca` | `m1_caral` | Workers walking to the Pyramid Mayor, the Sacred City in its "in use" phase |
| `inca` | `m5_yahuar_pampa` | Cusi Yupanqui's warriors meeting the Chanca line |
| `virreinato` | `m7_tupac_amaru` | Túpac Amaru II and his column in the plaza |
| `independencia` | `m8_independencia` | Miller's hussars charging |
| `republica` | `m_brena` | Cáceres and his infantry on the march |

- Regenerate with `node scripts/capture_home.mjs --gpu` (`--only=preinca`, `--draft` for a trial in `review/home/`).
- The units are staged with the trailer library and the HUD is hidden. Nothing else is added to or removed from the
  scene, except trees between the lens and the action in `inca`.
- 1920x1080 WebP, plus a 900x1000 crop for phones (`*-phone.webp`); +6% saturation, and +14% brightness in
  `virreinato`.
