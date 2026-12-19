// Appended to the bundled Tesseract runtime inside a dedicated offline worker.
let engine, api;
self.onmessage = async ({ data }) => {
  try {
    if (data.model) {
      engine = await TesseractCore();
      engine.FS.writeFile(data.lang + ".traineddata", data.model);
      api = new engine.TessBaseAPI();
      if (api.Init(".", data.lang, 1) !== 0)
        throw Error("Could not initialize the language model.");
      api.SetPageSegMode(3);
      self.postMessage({ ready: true });
    } else {
      engine.FS.writeFile("/input", data.image);
      if (api.SetImageFile(1, 0) !== 0)
        throw Error("Could not read this page image.");
      api.SetSourceResolution(200);
      if (api.Recognize(null) !== 0) throw Error("Text recognition failed.");
      const text = api.GetUTF8Text(),
        tsv = api.GetTSVText(0);
      api.Clear();
      engine.FS.unlink("/input");
      self.postMessage({ text, tsv });
    }
  } catch (e) {
    self.postMessage({ error: e.message || "Text recognition failed." });
  }
};
