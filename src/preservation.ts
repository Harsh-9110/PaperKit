import { PDFDocument, PDFHexString, PDFName, PDFString } from "pdf-lib";
import { type Input, encode, render } from "./pdf";
import { pdfResult } from "./raster";
import srgb from "./srgb.icc?url&inline";

// Start with a clean file so scripts, attachments, source color spaces and unembedded fonts are absent.
export async function archive(
  input: Input,
  pages: number[],
  dpi: number,
  report: (s: string) => void,
) {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  const ctx = pdf.context;
  const icc = Uint8Array.from(atob(srgb.split(",")[1]), (c) => c.charCodeAt(0));
  const profile = ctx.register(ctx.flateStream(icc, { N: 3 }));
  const intent = ctx.register(
    ctx.obj({
      Type: "OutputIntent",
      S: "GTS_PDFA1",
      OutputConditionIdentifier: PDFString.of("sRGB"),
      Info: PDFString.of("sRGB"),
      DestOutputProfile: profile,
    }),
  );
  pdf.catalog.set(PDFName.of("OutputIntents"), ctx.obj([intent]));
  const id = PDFHexString.of(crypto.randomUUID().replaceAll("-", ""));
  ctx.trailerInfo.ID = ctx.obj([id, id]);
  const metadata =
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n' +
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
    '<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>' +
    '</rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>';
  pdf.catalog.set(
    PDFName.of("Metadata"),
    ctx.register(
      ctx.stream(new TextEncoder().encode(metadata), {
        Type: "Metadata",
        Subtype: "XML",
      }),
    ),
  );
  for (const [index, n] of pages.entries()) {
    report("Archiving page " + (index + 1) + " of " + pages.length);
    const { canvas, w, h } = await render(input.view!, n, 0, 0, dpi);
    const img = await pdf.embedPng(await encode(canvas, "image/png"));
    pdf.addPage([w, h]).drawImage(img, { width: w, height: h });
    canvas.width = 0;
  }
  return pdfResult(
    input,
    "PDF-A-2b",
    await pdf.save({ useObjectStreams: false }),
  );
}
