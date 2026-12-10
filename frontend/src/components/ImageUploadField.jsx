import { useEffect, useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';

export function ImageUploadField({
  label = 'Item Image',
  preview,
  onChange,
  error,
  required = false,
  helperText = 'PNG, JPG or WEBP up to 10MB',
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (!preview && inputRef.current) {
      inputRef.current.value = '';
    }
  }, [preview]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChange({ file, previewUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleClear = () => {
    if (inputRef.current) inputRef.current.value = '';
    onChange({ file: null, previewUrl: '' });
  };

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-200">
        {label} {required && <span className="text-rose-400">*</span>}
      </label>

      {preview ? (
        <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-slate-950/70">
          <img
            src={preview}
            alt="Uploaded item preview"
            className="h-56 w-full object-cover"
          />
          <button
            type="button"
            onClick={handleClear}
            className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/50 hover:text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition ${
            error
              ? 'border-rose-500/60 bg-rose-500/5'
              : 'border-slate-700/80 bg-slate-900/40 hover:border-cyan-400/50 hover:bg-slate-900/70'
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <ImagePlus className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-200">
            Click to upload an evidence photo
          </p>
          <p className="mt-1 text-xs text-slate-400">{helperText}</p>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
    </div>
  );
}
