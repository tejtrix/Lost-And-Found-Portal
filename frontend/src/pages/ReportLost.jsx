import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, FilePlus2, Loader2, Sparkles } from 'lucide-react';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../data/mockData';
import { useLostFound } from '../context/LostFoundContext';
import { ImageUploadField } from '../components/ImageUploadField';

const initialFormState = {
  name: '',
  category: '',
  description: '',
  brand: '',
  color: '',
  location: '',
  dateTime: '',
  privateOwnershipDetails: '',
  imageFile: null,
  imagePreview: '',
};

export function ReportLost() {
  const [form, setForm] = useState(initialFormState);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedItem, setSubmittedItem] = useState(null);
  const { submitLostItem } = useLostFound();
  const navigate = useNavigate();

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Item name is required.';
    if (!form.category) nextErrors.category = 'Please choose a category.';
    if (form.description.trim().length < 10) {
      nextErrors.description = 'Please enter at least 10 characters describing the item.';
    }
    if (!form.color.trim()) nextErrors.color = 'Primary colour helps AI matching.';
    if (!form.location) nextErrors.location = 'Last seen location is required.';
    if (!form.dateTime) nextErrors.dateTime = 'Date and time are required.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError('');
    setSubmittedItem(null);

    try {
      const created = await submitLostItem({
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim(),
        brand: form.brand.trim() || 'Unspecified',
        color: form.color.trim(),
        location: form.location,
        dateTime: form.dateTime,
        privateOwnershipDetails: form.privateOwnershipDetails.trim(),
        imageFile: form.imageFile,
      });

      setSubmittedItem(created);
      setForm(initialFormState);
    } catch (err) {
      setSubmitError(err?.message || 'Could not submit lost item report.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full rounded-xl border bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none transition ${
      hasError
        ? 'border-rose-500/60 focus:border-rose-400'
        : 'border-slate-700/80 focus:border-cyan-400/70'
    }`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
          <FilePlus2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Report Lost Item</h1>
          <p className="text-sm text-slate-400">
            Provide visual and contextual clues so AI Detective can scan found reports.
          </p>
        </div>
      </div>

      {submitError && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <p>{submitError}</p>
        </div>
      )}

      {submittedItem && (
        <div className="space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-emerald-200">
                  Lost report saved to SQLite: {submittedItem.name}
                </p>
                <p className="text-xs text-emerald-300/80">
                  Stored in database and added to the live dashboard feed.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="shrink-0 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              View on Dashboard
            </button>
          </div>

          {submittedItem.aiDescription && (
            <div className="rounded-xl border border-cyan-500/30 bg-slate-950/60 p-3 text-xs text-slate-200">
              <p className="mb-1 flex items-center gap-1.5 font-semibold text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                Gemini Vision Analysis
              </p>
              <p className="leading-relaxed text-slate-300">{submittedItem.aiDescription}</p>
            </div>
          )}

          {submittedItem.aiError && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              Report saved, but Gemini Vision analysis was skipped: {submittedItem.aiError}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="glass-card space-y-5 rounded-3xl p-6 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Item Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g., Black Sony Headphones"
              className={inputClass(errors.name)}
            />
            {errors.name && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Category <span className="text-rose-400">*</span>
            </label>
            <select
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              className={inputClass(errors.category)}
            >
              <option value="">Select category</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.category}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-200">
            Description <span className="text-rose-400">*</span>
          </label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Describe distinguishing features, stickers, scratches, or contents..."
            className={inputClass(errors.description)}
          />
          {errors.description && (
            <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
              <AlertCircle className="h-3.5 w-3.5" />
              {errors.description}
            </p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Brand
            </label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => updateField('brand', e.target.value)}
              placeholder="e.g., Apple, Hydro Flask, Fossil"
              className={inputClass(false)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Colour <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={form.color}
              onChange={(e) => updateField('color', e.target.value)}
              placeholder="e.g., Matte Black, Cobalt Blue"
              className={inputClass(errors.color)}
            />
            {errors.color && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.color}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Last Seen Location <span className="text-rose-400">*</span>
            </label>
            <select
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              className={inputClass(errors.location)}
            >
              <option value="">Select campus location</option>
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            {errors.location && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.location}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Date and Time <span className="text-rose-400">*</span>
            </label>
            <input
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => updateField('dateTime', e.target.value)}
              className={inputClass(errors.dateTime)}
            />
            {errors.dateTime && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.dateTime}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-200">
            Private Ownership Details (Hidden for Verification)
          </label>
          <textarea
            rows={2}
            value={form.privateOwnershipDetails}
            onChange={(e) => updateField('privateOwnershipDetails', e.target.value)}
            placeholder="Private clues only you know (e.g., last 4 serial digits, lockscreen image, sticker inside lid, card name)..."
            className={inputClass(false)}
          />
          <p className="mt-1 text-xs text-slate-400">
            Never shown publicly; used by the Ownership Verification Agent to prevent false claims.
          </p>
        </div>

        <ImageUploadField
          label="Item Image (Optional reference photo)"
          preview={form.imagePreview}
          onChange={({ file, previewUrl }) =>
            setForm((prev) => ({
              ...prev,
              imageFile: file,
              imagePreview: previewUrl,
            }))
          }
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => navigate('/')}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Saving & Analyzing...' : 'Submit Lost Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
