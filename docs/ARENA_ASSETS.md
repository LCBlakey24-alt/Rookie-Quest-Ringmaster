# Arena assets

Where every model on the 3D stages comes from, what was looked at and left out, and how to rebuild the kit. Music and sound effects are in [Audio credits](AUDIO_CREDITS.md). Bodies, skin and hair are in [Ringside](RINGSIDE.md#model-sources-and-rebuilding).

Every file used here is CC0, a public domain dedication that allows selling the game. Nothing is loaded from another site while the game runs. No model carries a real company's name or logo.

## What the game uses

| Pieces in the kit | Source | Made by | Licence |
| --- | --- | --- | --- |
| Truss bay, foot, corner block and cap; can, barn-door, bank and moving lamps; five loudspeakers; barrier; microphone; steps | [LowPoly Concert Props](https://opengameart.org/content/lowpoly-concert-props) on OpenGameArt | iPoly3D | CC0 1.0 |
| Line-array speaker | [Line array speaker](https://3dassets.dev/assets/live-music-venue-and-festival-stage-line-array-speaker-7500d812) in the Live Music Venue and Festival Stage pack | 3dassets.dev, which says its models are made with AI | CC0 1.0 |
| Camera crane | [Camera crane](https://3dassets.dev/assets/martial-arts-dojo-and-fight-stages-camera-crane-9e5c75f1) in the Martial Arts Dojo and Fight Stages pack | 3dassets.dev, as above | CC0 1.0 |
| Square and tall screen panels, hanging bar, hoist, large spot and beam lamp | Drawn in `tools/build_arena_kit.mjs`. No file was used. | This project | This project's |

The drawn pieces follow the sizes printed on five public pages at innerscene.com, whose text says the parts are generic and in the public domain: a [square panel](https://www.innerscene.com/tools/library/3d-parts/indoor-led-panel-cabinet-500-x-500-mm-p2-6-67d8fd91) of 500 × 500 × 80 mm, a [tall panel](https://www.innerscene.com/tools/library/3d-parts/indoor-led-panel-cabinet-500-x-1000-mm-p2-6-6d9d454f) of 500 × 1000 × 85 mm, a [hung wall](https://www.innerscene.com/tools/library/3d-parts/flown-stage-led-wall-6-x-3-5-m-on-a-truss-header-6a06dbf7) on hanging bars, box truss and chain hoists, a [large spot](https://www.innerscene.com/tools/library/3d-parts/moving-head-spot-large-dbfdaade) and a [beam lamp](https://www.innerscene.com/tools/library/3d-parts/moving-head-beam-4ccf5de7).

`ui/js/ringside-kit-models.mjs` holds all 41 pieces in 446 kB. The page loads it only when someone opens a 3D match or the stage builder.

## Looked at and not used

- **The rest of the two 3dassets.dev packs** (55 and 69 models, all CC0). Each was downloaded and drawn. Many have parts that float apart, among them the pack's own screen panel, moving lamp, mixing desk and road cases. The whole festival stage has 221,584 triangles and comes as one fixed piece. The pack's rings are plainer than the game's own. Sound pieces that could be used later include the security tower, roof canopy, drum riser, scoreboard and commentary desk.
- **The five innerscene.com files themselves.** The site refuses scripted downloads, so they were not taken. They can be downloaded by hand from the pages above.
- **The Poly Pizza Concert Pack.** The site refuses scripted visits, so its authors and licences could not be checked.
- **Poly Haven textures.** All CC0. None is used yet.

## Rebuilding the kit

Download the OpenGameArt archive and the two GLB files, then run:

```bash
node tools/build_arena_kit.mjs <concert.gltf> <folder with line-array-speaker-cabinet.glb and camera-crane.glb>
```

The archive used here has the SHA-256 `d62ff561818f52a1075debb5f71a7785200d9c7e8e0f6d2340f770f5113a57cd`. The tool cuts the scene into separate pieces, sets them to metres, and puts the origin where a piece stands or hangs. A lamp comes apart into yoke, head and glass, so it can pan and tilt.

## How the pieces go together

A stage is a list of pieces, each with a place, a turn, a size and a colour. The list has at most 160. `stage-build.mjs` holds the format and the rules, `ringside-build.mjs` draws it, and the [stage builder](ARENA_WORKSHOP.md#build-a-stage) edits it.

- Frames stand on the floor, join a frame that stands, or hang from the roof on cables.
- Screens and lamps need a frame to hold them.
- A frame never passes through a screen. A screen in the way of a frame comes out in front of it on brackets. If there is no room for that, the change is refused.
- Repeated pieces are drawn together as instances and share materials.
