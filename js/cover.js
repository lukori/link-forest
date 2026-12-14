// The first page of a PDF as a JPEG, for the card's cover picture. pdf.js (vendor/pdfjs, Mozilla, Apache 2.0) loads only when a PDF is added.
// Only the top of the page is kept (a card shows its picture at most 1.15 times taller than wide), so the title shows.
const at = p => new URL('../vendor/pdfjs/' + p, import.meta.url).href;
export async function firstPage(f, w = 900) {
  const pdfjs = await import(at('pdf.min.mjs')); pdfjs.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
  try {
    const page = await doc.getPage(1), v = page.getViewport({ scale: w / page.getViewport({ scale: 1 }).width }), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.round(v.width); c.height = Math.round(Math.min(v.height, v.width * 1.15)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: v }).promise;
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .86)); return new File([b], 'cover.jpg', { type: 'image/jpeg' });
  } finally { doc.destroy(); }
}
