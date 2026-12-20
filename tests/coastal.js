import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export async function fixture(language = "en", blankPage = true) {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.08, 0.21, 0.29),
    green = rgb(0.06, 0.48, 0.43);
  const copy = [
    [
      "Coastal restoration",
      "Our team planted 240 trees along the coast in April.",
      "The trees protect the shoreline from strong winds.",
      "The survey covered six sites across the bay.",
    ],
    [
      "Summer fieldwork",
      "Volunteers will return in June to measure water quality.",
      "The team will check the trees every month.",
      "Researchers will publish the final report in August.",
    ],
  ];
  if (language === "es")
    copy[0] = [
      "El jardín",
      "El jardín está abierto todos los días.",
      "La biblioteca está cerca de la escuela.",
    ];
  if (language === "fr")
    copy[0] = [
      "Le jardin",
      "Le jardin est ouvert tous les jours.",
      "La bibliothèque est près de l’école.",
    ];
  for (const [i, [title, ...lines]] of copy.entries()) {
    const p = doc.addPage([520, 650]);
    const write = (text, y, size, color, font) =>
      p.drawText(text, { x: 38, y, size, color, font });
    p.drawRectangle({ x: 0, y: 642, width: 520, height: 8, color: green });
    write("NORTHWIND     /     FIELD NOTES", 586, 10, green, bold);
    write(title, 512, 32, navy, bold);
    p.drawLine({
      start: { x: 38, y: 484 },
      end: { x: 482, y: 484 },
      color: navy,
      thickness: 0.7,
    });
    lines.forEach((line, j) => write(line, 450 - j * 31, 13, navy));
    if (language === "en") {
      p.drawRectangle({
        x: 38,
        y: 135,
        width: 444,
        height: 176,
        color: rgb(0.93, 0.97, 0.96),
      });
      write("    FIELD SURVEY    /    SITES BY REGION", 275, 10, green, bold);
      for (const [k, name] of ["North", "West", "South"].entries()) {
        write("    " + name, 237 - 32 * k, 12, navy);
        p.drawRectangle({
          x: 124,
          y: 236 - 32 * k,
          width: [232, 120, 297][k],
          height: 12,
          color: green,
        });
      }
    }
    write("Research update     /     0" + (i + 1), 45, 10, navy);
  }
  if (blankPage) doc.addPage([520, 650]);
  return {
    name: "coastal-study.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}
