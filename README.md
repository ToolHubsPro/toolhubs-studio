# ToolHubs

[ToolHubs](https://toolhubs.pro/) is a collection of browser-based image and document tools. You can resize photos, compress images, convert formats and prepare files for upload forms.

## When a file fits the size limit but fails the pixel check

A file can meet a byte limit and still have the wrong dimensions. To see when that happens, we converted three 1080 × 720 JPEGs to WebP with the [bulk compressor](https://toolhubs.pro/compress-image#bulk) in Chromium 133.0.6943.0.

| Source file | Input bytes | 25 KB target | 100 KB target |
| --- | ---: | --- | --- |
| [Landscape](sample-landscape.jpg) | 120,701 | 24,726 bytes · 1080 × 720 | 98,162 bytes · 1080 × 720 |
| [Forest](sample-forest.jpg) | 169,329 | 23,872 bytes · 918 × 612 | 99,600 bytes · 1080 × 720 |
| [City](sample-city.jpg) | 172,846 | 24,958 bytes · 780 × 520 | 99,870 bytes · 1080 × 720 |

### Repeat the test

1. Save the three original JPEGs linked above.
2. Add them to the bulk compressor and select WebP.
3. Set the per-file target to 25 KB, compress and inspect each result. Repeat with 100 KB using the original files.
4. Compare file sizes and pixel dimensions with the [published measurements](https://toolhubs.pro/compress-image#compression-test). Browser encoders can produce different results.

The [compression code](bulk.js) uses 1,000 bytes per KB. It searches for a quality setting that fits the target, then reduces the dimensions if needed. If an upload form requires a specific image format or exact dimensions, check those requirements before submitting.

## Privacy

The compression test runs on your device. See [how to check network activity](https://toolhubs.pro/privacy-how-it-works) to verify what your browser sends.
