"use client";

import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";

export default function ImageUpload({
  image,
  onChange,
  hint,
}: {
  image: string | null;
  onChange: (dataUrl: string | null) => void;
  hint: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    if (file.size > 8 * 1024 * 1024) return alert("图片不能超过 8MB");
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result as string);
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      {image ? (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="已上传" className="max-h-56 rounded-md border border-[var(--line)]" />
          <button
            onClick={() => onChange(null)}
            className="absolute -top-2 -right-2 w-6 h-6 bg-[var(--ink)] text-white rounded-full flex items-center justify-center"
            title="移除图片"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          className="w-full border-2 border-dashed border-[var(--line)] rounded-lg py-8 flex flex-col items-center gap-2 text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
        >
          <ImagePlus className="w-6 h-6" />
          <span className="text-sm">{hint}</span>
        </button>
      )}
    </div>
  );
}
