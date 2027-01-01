# Voyager evidence explorer

The explorer loads five recorded model traces. It runs entirely from the static files on GitHub Pages. Choose a case, select a layer, compare weighted scores or signed margin contributions, and download the full trace.

| Case           | Source                             | Voyager  | Final-layer GL-MCM |
| -------------- | ---------------------------------- | -------- | ------------------ |
| OOD correction | iNaturalist flowers                | OOD-like | ID-like            |
| ID recovery    | ImageNet validation, folding chair | ID-like  | OOD-like           |
| Texture shift  | DTD honeycomb texture              | OOD-like | ID-like            |
| OOD correction | SSB-Hard yellow bird               | OOD-like | ID-like            |
| OOD correction | SSB-Hard puffins, selected crop    | OOD-like | ID-like            |

We selected five cases where Voyager corrects a last-layer error. Reference labels reflect benchmark membership. Use full-set results to estimate performance.

## Provenance

The five traces use the project's CLIP ViT-B/16 backbone and five trained routers from the WACV context-free, 1,981-expert recipe. Model fingerprint: `vitb16-n5-20a178a9b137`. The SSB-Hard yellow bird uses the same crop and scores as the layer-11 walkthrough. The puffin photo comes from SSB-Hard image `n02048353_1128.JPEG`. We chose a crop with corners (0, 9) and (188, 197) in the 224 × 224 source and resized it to the model input. The result applies to this crop. The other cases come from ImageNet validation, DTD and iNaturalist. Candidate images were extracted from the matching dataset ordering; each published 224-pixel crop was rerun through the actual model to verify its decision pair. Full images and training checkpoints are not part of this website.

The ensemble threshold is the fifth percentile of 50,000 cached ImageNet validation scores. The final-layer baseline has its own fifth-percentile threshold. Both thresholds and all router weights stay fixed during example selection and inference. Reported retention applies to the reference set. This interactive reproduction does not replace the paper's benchmark results.

For selected subset `E_r`, layer weight is `w_l = (1/5) sum_r 1[l in E_r]/|E_r|`. Weights sum to one; the routed score is `sum_l w_l S_l`. The signed margin terms `w_l (S_l - threshold)` sum to the decision margin. These are exact arithmetic contributions, not causal attributions or independently calibrated layer decisions. The local map displays patch ID-class matches from attention value tokens, not attention weights or saliency. Layer maps use separate scales.

Images are small benchmark crops used to document the corresponding experiment outputs. Their dataset and original rights remain with their respective owners; the repository's code license does not grant a separate image license.

There is no live inference or image upload. The browser loads the selected traces and their matching images from the website.

## Validation

- Raw feature and score extraction matched the experiment's original GL-MCM helper.
- Cached routing, fixed calibration and score/margin arithmetic checks passed.
- All five published crops confirmed their stated decision pairs in real inference.
- Browser checks covered case selection, chart modes, layer selection, opacity and JSON export.
- Responsive review covered 1440, 768 and 390 pixel widths.
