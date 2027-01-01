# Voyager project page

Standalone, buildless project page for the existing `Mezosky/mezosky.github.io` Jekyll site. The intended published route is `/voyager/`. Jekyll copies this directory without a layout or front matter; the page does not load or modify the main site's theme. The figures run without a backend, CDN scripts or npm dependencies.

The optional footer counts approximate visits to the published project page through [Abacus](https://v2.jasoncameron.dev/abacus/). It starts at deployment. A sessionStorage flag prevents repeat increments on refresh in the same tab. Visits are public counts, not unique people. No request runs on preview hosts or with Do Not Track or Global Privacy Control enabled. The counter sends no credentials, full page URL or visitor identifier. As with any external request, the service receives network metadata including the IP address and origin. It can miss blocked requests, and the public count can be inflated or expire after inactivity. If the service is unreachable, the footer omits the count.

## Preview and publication

From the website repository root, run `python3 -m http.server 8765`, then open `http://localhost:8765/voyager/`. Use HTTP to let the browser load the JSON traces and binary measurements.

The published page is https://mezosky.github.io/voyager/. The original checkout is `/mnt/bkp2/Ignacio_projects/mezosky.github.io` on AIML-PC. Merge updates into `master` to invoke the existing deployment workflow. Changes in a feature branch are not published until merged and deployed.

## Content and sources

- Method name: **Voyager**. **DynAMO** is the implementation repository. GitHub confirms it is currently private; the page labels the release as pending and avoids sending public visitors to a private 404 page. Repository visibility was not changed.
- Full title and author affiliations match the camera-ready paper prepared on 2 November 2026.
- `assets/manuscript.pdf` is that completed camera-ready PDF, not the anonymous Round 2 PDF.
- The FPR@95 tables are transcribed from `tables/main_results.tex` in Round 2 v2; all 80 values across both shot settings were checked against the source. Numbers and figures were preserved by the camera-ready revision.
- All headline results are explicitly ImageNet-1K / CLIP ViT-B/16 / four ID shots per class **plus WebContEX**. Local-Prompt's four-shot average is 27.66; Voyager's is 18.86. The 8.8-point difference is rounded. One-shot Local-Prompt is the authors' rerun.
- `method.webp` is extracted from Figure 4 in the completed camera-ready PDF, including the corrected context label.
- The linked heatmaps at `#layer-use` use the aggregate measurements from `voyager_layer_distribution.json`. Inclusion is a percentage. Enrichment is the mean of five differences in percentage points, each relative to that router’s dataset average over layers 1–11. The orange outlines use the original five-router agreement flags. Layer 12 is always included. Without JavaScript the page shows HTML tables.
- `#routed-examples` pairs the OOD rates in `#route-data` with the 12 unfiltered samples in Figure Q.1. The 132 counts in the twelve `.route-counts` rows come from `imagenet_voyager_route_evidence.json` and the images are the corresponding 224 × 224 model inputs. The orange bars mark the three highest rates per dataset. These random samples are separate from the five selected demo cases.
- `#sparse-experts` reproduces the separate random-subset experiment in `fig_sparsity_analysis.pdf`. Both metrics in `#sparse-data` are percentages across five runs, with sample standard deviations in percentage points. Each run averages DTD, iNaturalist, Places and SUN equally. This comparison uses MCM with CLIP ViT-B/32. The learned Voyager results appear in the benchmark section. Browsers without JavaScript use an HTML table.
- The twelve crops in `assets/routes/` come from DTD, iNaturalist, Places and SUN. The underlying benchmark images remain the property of their respective rights holders.
- Albert Sans is self-hosted, by Rodrigo Fuenzalida; its SIL Open Font License is included in `assets/AlbertSans-OFL.txt`. The implementation repository has an MIT licence.
- `social.png` is a screenshot of this page. No stock footage or generated photography is used.

## Interactions and access

The layer lesson compares final-layer scoring, fixed fusion and one Voyager router using penguin/puffin teaching examples. It draws the actual structural difference: score selection, fixed averaging, and feature-conditioned expert selection. Routes are explicitly illustrative. Every subset includes the final layer. Native input radios, method buttons on small screens and an optional path trace control provide access. Without JavaScript, all three default structural diagrams remain readable.

The results default to four shots and the average column. On phones an OOD-shift select shows one metric column at a time while keeping every method visible. The accompanying prose retains the SUN and DTD baseline wins. The full four-shot table, method description, first research figure, and citation are present without JavaScript; extra figures have a no-script fallback. Copying BibTeX falls back to selecting the text if clipboard access fails.

Citation metadata is provisional camera-ready metadata, with no fabricated DOI or page numbers. Replace it with the final proceedings record when available. If a later paper changes results, update both the static default table in `index.html` and the one-/four-shot arrays in `script.js`.

## Validation

- JavaScript syntax and design source lint.
- Browser inspection at 1440, 768, and 390 CSS pixels.
- Routing modes, input changes, shot changes, shift selection, research figure changes, details panels, and clipboard copying checked in the browser.
- All local asset references checked; PDF title and author block verified.
- No full Jekyll build was run on AIML-PC: its Ruby environment has Bundler but no Jekyll executable. This addition consists only of static files; the existing GitHub pull-request build remains the integration check.

Design direction: **One motif**, seed **1931247166**. The sparse, final-layer-anchored expert supplies the recurring layer-stack shape. The proof layout was redrawn to a table because the content is quantitative evidence, not partner logos; the palette was mapped to the paper's scientific figures and the navy/teal consultation direction. The folder-stack hero geometry is expressed as actual CLIP layers, and a manually selected figure replaces automatic cycling so readers control scientific comparisons. The live element is the binary routing explainer. Motion is limited to layer entrances, section entrances, and control feedback; no unrelated footage was added.

## Layer maps in Figure Q.1

Selecting a photo opens its layer viewer. The outer plot covers layers 1–11. The viewer includes the mandatory layer 12. The signed bars use the routes produced from the cached experiment features and the original unblurred scores in `assets/routes/layers.json`. Each router gives equal weight to every layer it selects, then the five routers are averaged. The chart checks all 132 auxiliary counts against the paper. The thresholds come from the same ImageNet validation calibration as the demo.

A fresh CLIP ViT-B/16 pass on each original crop produced the reference for the sensitivity test. The last iNaturalist photo changed router choices on the fresh pass, so we kept the paper routes for the bars and used only the fresh layer scores for the maps. Baseline and ensemble decisions agreed on all twelve photos. No sample was replaced.

Each `assets/routes/*.bin` contains 2,026 records of twelve little-endian Float32 GL-MCM layer scores. The first record is the matching unblurred reference. The remaining 2,025 records use the same blur window, raster order, stride, aggregation and independent normalization as the demo below. A layer can respond to blur while contributing zero to the recorded prediction. These maps measure sensitivity to local blur, and do not assign causal credit to pixels.

## Recorded sensitivity demo

The expandable `#demo` section accepts `?example=routing-win`, `id-rescue`, `texture-win`, `bird-win` or `puffin-win` before the fragment. The image wipe compares the original 224 × 224 crop with its score sensitivity to local blur. Both detectors and the selected layer bars use the same image. The readout distinguishes the baseline’s independently calibrated margin from layer 12’s weighted contribution to Voyager.

Each `demo/examples/*-blur.bin` stores a 45 × 45 grid in row-major order with 13 little-endian Float32 scores per position. Each record contains the recomputed Voyager ensemble score followed by CLIP layer scores 1–12. For each position we replaced one 48 × 48 window with the same area of the Gaussian-blurred crop (radius 15). Top-left coordinates run from 0 through 176 in steps of 4. These measurements use the same model and original crops as the five JSON traces. The unperturbed scores, thresholds and routes matched the original traces. The demo and Figure Q.1 average the unblurred score minus the perturbed score over windows covering each pixel. Higher scores are more ID-like. Negative differences favor OOD (teal), positive differences favor ID (orange), and zero means no net change. The scale is symmetric around zero with limits set by the largest absolute mean difference on this map. The white contour marks the top decile by absolute mean difference. These local perturbations can overlap and do not add up to the score. The separate yellow-bird walkthrough uses absolute sensitivity and its gold outline as before.

The detailed explorer at `demo/` has a second wipe for patch-level class matches. Its map and the blur test answer different questions. All outputs are recorded and no images are uploaded.

The compact WebContEX galleries at `#gallery` open in a native dialog. The 22 image pairs stay synchronized with the active chart markers, similarities and credits.

## Interactive architecture

`#architecture` reproduces the three-panel method figure as an inline SVG, retaining the paper bird photographs through clipped SVG viewports. All other component shapes, labels, arrows, icons and distributions are vector elements. Each animated signal and its static wire reference the same `<defs><path>` through `<use>`, so motion cannot drift away from its arrow at another screen size.

Nine clickable components explain input images, both frozen encoders, layer scores, anchored experts, the feature-conditioned router, detector output, training data and objective. Flames and snowflakes are separately clickable and keyboard accessible. The deployed objective is shown explicitly as soft top-32 target cross-entropy plus `0.01 Lbal`; fixed equal expert weights and the five-router inference ensemble are distinguished from router learning.

Moving distribution curves are conceptual illustrations, not measured densities or training dynamics. Snowflake motion is decorative; the weights stay frozen. Signals, curves and icons animate automatically while visible, with no motion-pause control. Reduced-motion preferences disable them. Walkthrough playback is opt-in, pauses while offscreen or hidden, and stops when a visitor chooses a part. On small screens the native part selector pans the same SVG to its component; the page itself does not scroll horizontally. The original paper figure remains linked.

The architecture interaction was checked at 1440, 768 and 390 pixels, including all nine explanations, icon clicks, keyboard activation, next/previous controls, walkthrough playback and shared-path geometry.

The router inset is an enlarged view of the narrow Voyager block, joined by a static dashed magnification guide. The inset has a dashed boundary and its own solid feature-input arrow; it is not an additional downstream module. Curved dashed routing choices stay separate from this structural guide.

## WebContEX walkthrough

The training-context section follows paper Section 5 and Algorithm C.1 through a worked example. WordNet links daisy (n11939491) and rose (n12620196) in seven steps. The expanded path uses plain English for spermatophyte. The images, retrieval settings, feature caching and router fitting follow the original recipe. It presents WebContEX only; ID-only crop and feature-synthesis baselines are not part of this walkthrough.

`context-floor.png`, `context-bell.png`, `context-shore.png` and `context-hut.png` are unmodified image objects extracted from Figure C.1 in the camera-ready paper. They illustrate the retrieved training context, not new retrievals or target-OOD inputs. Their original image rights remain with their respective owners. The construction settings and 5,078-entry pool count match the paper. Semantic and within-shard duplicate checks are not described as a cross-dataset image-disjointness guarantee.

## Space identity

The author-requested rocket emoji is Voyager’s brand symbol in the project page, demo header, router inset and favicon. A midnight-blue hero and footer use a small local SVG star field. The opening shows twelve CLIP layers around each of five recorded examples. Each lit arc counts one router that included the layer. Mint and peach indicate contributions toward OOD and ID respectively. The prediction is compared with the final layer and the reference label. Image transitions replace the travelling rocket; the emoji remains the brand mark. Scientific method panels retain their light surfaces and original frozen/trainable icon meanings.

## Bird send-off

The opening puffin remains perched and tilts its head. The closing animation uses the same artwork with separate wing motion. The final scene animates takeoff, wing beats, gliding, landing and walking back to the launch point, alongside the walking penguin. Each character has its own motion, and the scene starts when visible. A reduced-motion setting keeps the birds perched. This is an illustration of the penguin and puffin example in the method diagram.

## Recorded layer contributions

The SSB-Hard example (n01565345_1058.JPEG) is a precomputed CLIP ViT-B/16 run. The GL-MCM final-layer detector accepts it. Voyager combines layers 3, 11 and 12 with weights 1/6, 4/15 and 17/30. Removing layer 11 recalculates the margin with the remaining weights normalized, keeping the same threshold. There is no new inference or router training. Each heatmap averages absolute score changes across the 48 × 48 blur windows covering each pixel, with a stride of 4 on a 224 × 224 crop. Maps have independent color scales.

## WebContEX plots

The paired UMAP shows one joint projection before and after revealing the web points. It uses the paper’s frozen CLIP ViT-B/16 features and original sampling script with seed 42, cosine distance, 45 neighbors and minimum distance 0.08. All 537 visible bins and 2,488 masked bins match the paper before rounding the coordinates to four decimals for the browser. The similarity plot uses a common bin width of 0.01 for 12,007 web and 50,000 ImageNet images. The separate pool-size experiment uses the four nested subsamples and full 5,078-image result from the paper.

The three images returned for “rose photo” come from the training manifest. The image viewer links to the Wikimedia Commons sources and licences. Without JavaScript the credits appear inline. Photos by Ashuti Pandey (CC BY-SA 4.0), Ludwig Schneider / Wikimedia (CC BY-SA 3.0) and Giles Laurent (CC BY-SA 4.0) have been resized and are displayed cropped.

The histogram and UMAP share 22 curated pairs from the retrieved pool. Both members of each pair appear in the projection. The paired ID photograph is the retrieved image’s nearest neighbor among the 50,000 ImageNet validation images, using cosine similarity in the original CLIP feature space. The blue histogram marker shows the ID image’s similarity to its own nearest other ID neighbor. The orange marker shows the pair similarity. The ID photographs are small validation-set excerpts for this scientific comparison. Web thumbnails link to the original Commons page, attribution and licence. Selecting a location on either map reveals the closest marked example on that map, with the same alternatives accessible by keyboard.

## November visual polish

Claude Desktop reviewed screenshots of the opening, method and results. The page now shares a midnight navy / cool-white / mint palette. Scientific panels keep dark ink on light surfaces; the Voyager results row uses navy and mint, preserving ID/OOD colours inside the method figure. The redundant local-detail analogy was removed while the structural comparison and its illustrative disclosure remain. The hero keeps the author-requested emoji in the brand; its image-led revision replaces the craft with recorded selections. Native controls, original figure geometry, scientific data and the continuously looping birds are preserved.

## Fixed evidence explorer

The public demo serves only five precomputed model traces. Upload controls, live API requests, availability checks and endpoint configuration were removed. The WebContEX walkthrough retains the retrieval pipeline, construction details and paper examples; its toy semantic-filter widget was removed.

## Image-led opening

The opening uses five cases where Voyager corrects a final-layer error. For each image the embedded `votes` and `parts` arrays come from `layers[].selected_by` and `layers[].margin_contribution` (in millionths, rounded to four decimals) in `demo/examples/{routing-win,id-rescue,texture-win,bird-win,puffin-win}.json`. The default focus is the largest absolute auxiliary contribution. All CLIP layers run. The arcs count selections, independently of contribution size. Choose a layer or use the arrow keys to display the signed blur map from the demo. Unused layers can be inspected but contribute zero to the ensemble. The circular crop is a preview. The demo shows the full square input. Tap the photo to toggle the overlay. The carousel starts on the puffins and advances every 7.5 seconds until interaction. Opening a specific example or requesting reduced motion disables automatic changes.

## Conference page

The WACV 2027 Orlando mark comes from the conference poster template. The Adelaide University and Australian Institute for Machine Learning lockup is the original institutional artwork from the poster. Both are embedded unchanged on white. The opening compares each stored final-layer GL-MCM decision against the five-router decision. Mint spokes show router 1's subset. The example link opens the matching precomputed trace in the demo.

The four per-shift comparisons use the GL-MCM and Voyager rows of Table 2. Changing the shot count updates both the plot and table. The controls from Tables 1 and 7 are separate experiments and remain fixed.
