/**
 * Build a downloadable PDF from JPEG page images. Arabic stays correctly shaped because
 * each page is a raster of the already-rendered RTL contract (html2canvas).
 * The source is cloned at A4 width so phone screenshots do not become tiny or huge pages.
 */

function concat(parts: Uint8Array[]) {
  const n = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const enc = new TextEncoder();

function pdfFromJpegs(pages: { jpeg: Uint8Array; w: number; h: number }[]): Blob {
  const pageIds: number[] = [];
  let nextId = 3;
  const pageObjs: { pageId: number; contentId: number; imageId: number; jpeg: Uint8Array; w: number; h: number }[] = [];
  for (const p of pages) {
    const pageId = nextId++;
    const contentId = nextId++;
    const imageId = nextId++;
    pageIds.push(pageId);
    pageObjs.push({ pageId, contentId, imageId, ...p });
  }

  const catalog = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  const kids = pageIds.map((id) => `${id} 0 R`).join(' ');
  const pagesObj = `2 0 obj\n<< /Type /Pages /Count ${pageIds.length} /Kids [${kids}] >>\nendobj\n`;

  const built: { id: number; bytes: Uint8Array }[] = [
    { id: 1, bytes: enc.encode(catalog) },
    { id: 2, bytes: enc.encode(pagesObj) },
  ];

  const A4W = 595.28, A4H = 841.89;
  for (const p of pageObjs) {
    const content = `q ${A4W} 0 0 ${A4H} 0 0 cm /Im${p.imageId} Do Q\n`;
    built.push({
      id: p.pageId,
      bytes: enc.encode(`${p.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4W} ${A4H}] /Contents ${p.contentId} 0 R /Resources << /XObject << /Im${p.imageId} ${p.imageId} 0 R >> >> >>\nendobj\n`),
    });
    built.push({
      id: p.contentId,
      bytes: enc.encode(`${p.contentId} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`),
    });
    const header = enc.encode(`${p.imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
    const footer = enc.encode('\nendstream\nendobj\n');
    built.push({ id: p.imageId, bytes: concat([header, p.jpeg, footer]) });
  }

  built.sort((a, b) => a.id - b.id);
  const chunks: Uint8Array[] = [enc.encode('%PDF-1.4\n')];
  let pos = chunks[0].length;
  const xref: number[] = [0];
  for (const obj of built) {
    xref[obj.id] = pos;
    chunks.push(obj.bytes);
    pos += obj.bytes.length;
  }
  const xrefStart = pos;
  const maxId = built[built.length - 1]?.id ?? 2;
  let xrefTable = `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= maxId; i++) xrefTable += `${String(xref[i] ?? 0).padStart(10, '0')} 00000 n \n`;
  xrefTable += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  chunks.push(enc.encode(xrefTable));
  return new Blob([concat(chunks)], { type: 'application/pdf' });
}

function dataUrlToBytes(dataUrl: string) {
  const b64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function rowIsBlank(data: Uint8ClampedArray, width: number, y: number) {
  let dark = 0;
  for (let x = 0; x < width; x += 3) {
    const i = (y * width + x) * 4;
    if (data[i] < 250 || data[i + 1] < 250 || data[i + 2] < 250) dark++;
    if (dark > 8) return false;
  }
  return true;
}

/** Prefer a nearby blank row so a page break does not slice a line of Arabic in half. */
function findBreak(canvas: HTMLCanvasElement, from: number, ideal: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return ideal;
  const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const min = Math.max(from + 40, ideal - 90);
  for (let y = ideal; y >= min; y--) {
    if (rowIsBlank(data, width, y)) return y;
  }
  return ideal;
}

async function sliceCanvas(canvas: HTMLCanvasElement): Promise<{ jpeg: Uint8Array; w: number; h: number }[]> {
  const pageRatio = 841.89 / 595.28;
  const pageHeight = Math.round(canvas.width * pageRatio);
  const pages: { jpeg: Uint8Array; w: number; h: number }[] = [];
  let y = 0;
  while (y < canvas.height) {
    const ideal = Math.min(canvas.height, y + pageHeight);
    const cut = ideal >= canvas.height ? canvas.height : findBreak(canvas, y, ideal);
    const h = Math.max(1, cut - y);
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = pageHeight;
    const ctx = slice.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    pages.push({ jpeg: dataUrlToBytes(slice.toDataURL('image/jpeg', 0.9)), w: slice.width, h: slice.height });
    y = cut;
  }
  return pages;
}

async function rasterize(element: HTMLElement) {
  await document.fonts.ready;
  const host = document.createElement('div');
  host.setAttribute('dir', 'rtl');
  host.setAttribute('lang', 'ar');
  host.style.cssText = 'position:fixed;inset-inline-start:-12000px;top:0;width:794px;background:#fff;padding:28px 32px;z-index:-1';
  const clone = element.cloneNode(true) as HTMLElement;
  clone.classList.remove('pdfsrc');
  clone.style.cssText = 'position:static;inset:auto;width:730px;background:#fff;padding:0';
  host.appendChild(clone);
  document.body.appendChild(host);
  try {
    const html2canvas = (await import('html2canvas')).default;
    return await html2canvas(host, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: 794,
    });
  } finally {
    host.remove();
  }
}

export async function downloadContractPdf(element: HTMLElement, filename: string) {
  const canvas = await rasterize(element);
  const pages = await sliceCanvas(canvas);
  const blob = pdfFromJpegs(pages);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export async function printContract(element: HTMLElement) {
  const w = window.open('', '_blank');
  if (!w) { window.print(); return; }
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>عقد إيجار</title>
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" rel="stylesheet">
    <style>
      body{font-family:"IBM Plex Sans Arabic",sans-serif;color:#23303A;margin:24px;line-height:1.75}
      img{max-width:100%}
      ul{list-style:none;padding:0}
      li{padding-inline-start:1.1em;position:relative}
      li::before{content:"•";position:absolute;inset-inline-start:0}
    </style></head><body>${element.innerHTML}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}
