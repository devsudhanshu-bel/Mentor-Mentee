import { useEffect, useState } from "react";
import { LoaderCircle, Upload } from "lucide-react";

import { errorText, getNfaSignature, saveNfaSignature } from "../../api/nfa.api";
import { card, input, label, primary, secondary } from "./ui";

// Shrinks phone photos and turns any browser-readable image into a PNG.
const toPng = async (file) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / bitmap.width, 500 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((png) => (png ? resolve(png) : reject(new Error("empty"))), "image/png")
  );
};

export default function SignatureForm({ me, onSaved, onCancel }) {
  const [fullName, setFullName] = useState(me.fullName);
  const [designation, setDesignation] = useState(me.designation);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let url = "";
    const show = (blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setPreview(url);
    };
    if (image) show(image);
    else if (me.hasSignature) getNfaSignature().then(show).catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [image, me.hasSignature]);

  const choose = async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      setImage(await toPng(file));
    } catch {
      setError("This image could not be read. Try another PNG or JPG.");
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!image && !me.hasSignature) return setError("Choose a signature image.");
    setSaving(true);
    setError("");
    const form = new FormData();
    form.append("fullName", fullName);
    form.append("designation", designation);
    if (image) form.append("signature", image, "signature.png");
    try {
      onSaved(await saveNfaSignature(form));
    } catch (failure) {
      setError(errorText(failure, "Unable to save your signature."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={card}>
      <h2 className="text-base font-semibold text-slate-900">Your signature</h2>
      <p className="mt-1 text-sm text-slate-500">
        Saved once and added only when you send or approve an NFA. Use a photo of your signature on
        plain white paper, cropped close.
      </p>

      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div>
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-3">
            {preview ? (
              <img src={preview} alt="Your signature" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-sm text-slate-400">No signature yet</span>
            )}
          </div>
          <label className={`${secondary} mt-3 cursor-pointer focus-within:ring-2 focus-within:ring-blue-300`}>
            <Upload size={16} /> {preview ? "Change image" : "Choose image"}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={choose} className="sr-only" />
          </label>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="nfa-sign-name" className={label}>Name</label>
            <input
              id="nfa-sign-name"
              className={input}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              disabled={me.nameLocked}
              maxLength={120}
              required
            />
          </div>
          <div>
            <label htmlFor="nfa-sign-role" className={label}>Designation (printed under your name)</label>
            <textarea
              id="nfa-sign-role"
              className={input}
              rows={2}
              value={designation}
              onChange={(event) => setDesignation(event.target.value)}
              disabled={me.designationLocked}
              maxLength={200}
              required
            />
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-5 flex justify-end gap-3">
        {onCancel && <button type="button" onClick={onCancel} className={secondary}>Cancel</button>}
        <button type="submit" disabled={saving} className={primary}>
          {saving && <LoaderCircle size={16} className="animate-spin" />} Save signature
        </button>
      </div>
    </form>
  );
}
