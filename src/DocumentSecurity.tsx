import { useState } from "react";
import { PDF, P12Signer } from "@libpdf/core";
import {
  LockKeyhole,
  FileCog,
  LoaderCircle,
  ShieldCheck,
  FileKey,
} from "lucide-react";
import { Pager, useExport, usePage, fitSheet } from "./desk";
import { type Input, type Result, open, dispose, render } from "./pdf";
import { format } from "./catalog";
import { imageCopy, pdfResult } from "./raster";

type Action = "protect" | "unlock" | "certificate" | "repair";
const descriptions = {
  protect: [
    "Set a password",
    "Encrypt this copy with AES-256. Keep the password somewhere safe. Paperkit cannot recover it.",
    "Protect PDF",
  ],
  unlock: [
    "Open with password",
    "Use the current document password. The saved copy will no longer require a password.",
    "Save unlocked copy",
  ],
  certificate: [
    "Sign with certificate",
    "Add a digital signature to the PDF using your private key. Readers show it in their signatures panel.",
    "Sign with certificate",
  ],
  repair: [
    "Recover a PDF",
    "Rebuild the document index and rewrite readable objects. Review the output for missing content.",
    "Repair PDF",
  ],
} as const;

async function repair(
  input: Input,
  images: boolean,
  report: (s: string) => void,
) {
  const message =
    "Could not rebuild this document. Try image recovery or another copy.";
  if (images) {
    const item = await open(input.file, false);
    try {
      if ((await item.view!.getPermissions()) !== null)
        throw Error("Use Unlock PDF before image recovery.");
      return await imageCopy(item, [], report, "recovered");
    } finally {
      dispose(item);
    }
  }
  const pdf = await PDF.load(new Uint8Array(await input.file.arrayBuffer()), {
    lenient: true,
  }).catch(() => {
    throw Error(message);
  });
  if (pdf.isEncrypted)
    throw Error("Use Unlock PDF before repairing a protected document.");
  if (!pdf.getPageCount()) throw Error(message);
  // LibPDF returns the original bytes for an unchanged document, even on full save.
  pdf.setModificationDate(new Date());
  pdf.setProducer("Paperkit PDF recovery");
  const bytes = await pdf
    .save({ incremental: false, useXRefStream: false })
    .catch(() => {
      throw Error(message);
    });
  const tail = new TextDecoder("latin1").decode(bytes.subarray(-2048));
  const offset = Number(tail.match(/startxref\s+(\d+)\s+%%EOF\s*$/)?.[1]);
  if (
    !offset ||
    new TextDecoder().decode(bytes.subarray(offset, offset + 4)) !== "xref"
  )
    throw Error(message);
  const result = pdfResult(input, "repaired", bytes);
  const check = await open(new File([result.blob], result.name), false).catch(
    () => {
      throw Error(message);
    },
  );
  try {
    if (check.count !== pdf.getPageCount()) throw Error(message);
    for (let i = 1; i <= check.count; i++) {
      report("Checking page " + i + " of " + check.count);
      await render(check.view!, i, 200);
    }
    return {
      ...result,
      notice:
        check.count +
        (check.count === 1 ? " page" : " pages") +
        " reopened. Check the recovered copy for missing content.",
    };
  } finally {
    dispose(check);
  }
}
async function secure(
  input: Input,
  id: Exclude<Action, "repair">,
  password: string,
  key?: File,
  reason?: string,
): Promise<Result> {
  const pdf = await PDF.load(
    new Uint8Array(await input.file.arrayBuffer()),
    id === "unlock" ? { credentials: password } : {},
  ).catch(() => {
    throw Error("Cannot open the PDF. Check the file and password.");
  });
  if (id === "unlock") {
    if (!pdf.isEncrypted)
      throw Error("This PDF is already open without protection.");
    if (
      !password ||
      !pdf.isAuthenticated ||
      (!pdf.getSecurity().hasUserPassword && !pdf.hasOwnerAccess())
    )
      throw Error("Incorrect PDF password.");
    if (!pdf.hasOwnerAccess() && !pdf.getPermissions().modify)
      throw Error("The owner password is required for this document.");
    pdf.removeProtection();
  } else if (pdf.isEncrypted)
    throw Error("Use Unlock PDF first, then select the unlocked copy.");
  else if (id === "protect") {
    pdf.setProtection({
      userPassword: password,
      algorithm: "AES-256",
      encryptMetadata: true,
    });
  } else {
    if (!key)
      throw Error("Choose a P12 or PFX file containing your private key.");
    const bytes = new Uint8Array(await key.arrayBuffer());
    try {
      const signer = await P12Signer.create(bytes, password, {
        buildChain: false,
      }).catch(() => {
        throw Error(
          "Could not open the signing key. Check the certificate file, format and password.",
        );
      });
      const result = await pdf.sign({
        signer,
        reason: reason?.trim() || undefined,
        level: "B-B",
      });
      if (result.warnings.some((w) => w.code === "MDP_VIOLATION"))
        throw Error("The document certification does not permit this change.");
      return {
        ...pdfResult(input, "signed", result.bytes),
        notice:
          result.warnings.map((w) => w.message).join(" ") ||
          "Signature added. Check certificate trust in your PDF reader.",
      };
    } finally {
      bytes.fill(0);
    }
  }
  const bytes = await pdf.save({ incremental: false });
  const check = await PDF.load(
    bytes,
    id === "protect" ? { credentials: password } : {},
  );
  if (
    !check.isAuthenticated ||
    check.isEncrypted !== (id === "protect") ||
    check.getPageCount() !== pdf.getPageCount()
  )
    throw Error("Verification failed. The new copy could not be opened.");
  return pdfResult(input, id === "protect" ? "protected" : "unlocked", bytes);
}

function Preview({ input }: { input: Input }) {
  const [num, go] = useState(1);
  const { page, failed } = usePage(input, num);
  return (
    <section className="panel files canvasPanel">
      <Pager num={num} total={input.count} go={go} />
      <div className="board">
        {failed ||
          (!page ? (
            <LoaderCircle className="spin" />
          ) : (
            <div className="sheet art" style={fitSheet(page, 100)}>
              <div className="preview">
                <img src={page.src} alt={"Page " + num} />
              </div>
            </div>
          ))}
      </div>
    </section>
  );
}
export function DocumentSecurity({ id, input }: { id: Action; input: Input }) {
  const [password, enter] = useState(""),
    [repeat, confirm] = useState(""),
    [reason, setReason] = useState("");
  const [key, choose] = useState<File>(),
    [images, salvage] = useState(false);
  const out = useExport();
  const [title, hint, label] = descriptions[id];
  const Icon = id === "repair" ? FileCog : LockKeyhole;
  async function process() {
    if (id === "repair") return repair(input, images, out.report);
    if (id === "protect") {
      if (!password.trim() || password.length < 8)
        throw Error("Use at least eight characters.");
      if (new TextEncoder().encode(password).length > 127)
        throw Error("Choose a shorter password (up to 127 UTF-8 bytes).");
      if (password !== repeat) throw Error("The passwords do not match.");
    }
    if (id === "unlock" && !password)
      throw Error("Enter your current PDF password.");
    const result = await secure(input, id, password, key, reason);
    enter("");
    confirm("");
    choose(undefined);
    return result;
  }
  return (
    <div className="workgrid studio">
      {input.view ? (
        <Preview input={input} />
      ) : (
        <section className="panel files locked">
          <Icon size={46} />
          <h2>{input.file.name}</h2>
          <p>
            {format(input.file.size)} ·{" "}
            {id === "repair" ? "Recovery mode" : "Protected document"}
          </p>
        </section>
      )}
      <section className="panel controls">
        <div className="settings" inert={!!out.busy}>
          <h4>{title}</h4>
          <p>{hint}</p>
          {id === "certificate" && (
            <>
              <label>
                <span className="row">
                  <FileKey size={17} />
                  Certificate file
                </span>
                <input
                  type="file"
                  ref={(ref) => {
                    if (ref && !key) ref.value = "";
                  }}
                  accept=".p12,.pfx"
                  onChange={(e) => {
                    choose(e.target.files?.[0]);
                    out.clear();
                  }}
                />
              </label>
              <label>
                Reason (optional)
                <input
                  placeholder="Approved for release"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    out.clear();
                  }}
                />
              </label>
              <p>
                Use your own PKCS#12 file. No online trust check or timestamp is
                requested.
              </p>
            </>
          )}
          {id === "repair" ? (
            <>
              <label>
                Recovery method
                <select
                  value={images ? "images" : "structure"}
                  onChange={(e) => {
                    salvage(e.target.value === "images");
                    out.clear();
                  }}
                >
                  <option value="structure">Rebuild structure</option>
                  <option value="images">Image recovery</option>
                </select>
              </label>
              {images && (
                <p>
                  Recreates pages as images. Text selection, form fields, links
                  and signatures will be lost.
                </p>
              )}
            </>
          ) : (
            <>
              <label>
                {id === "certificate"
                  ? "Certificate password"
                  : id === "unlock"
                    ? "PDF password"
                    : "New password"}
                <input
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => {
                    enter(e.target.value);
                    out.clear();
                  }}
                />
              </label>
              {id === "protect" && (
                <label>
                  Confirm password
                  <input
                    type="password"
                    autoComplete="off"
                    value={repeat}
                    onChange={(e) => {
                      confirm(e.target.value);
                      out.clear();
                    }}
                  />
                </label>
              )}
            </>
          )}
        </div>
        {out.action(label, process)}
        <small className="row">
          <ShieldCheck size={16} />
          Processed on this device
        </small>
      </section>
    </div>
  );
}
