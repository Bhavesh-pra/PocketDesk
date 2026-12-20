const modes = [
  ["eng", "English"],
  ["handwriting", "Handwritten English"],
  ["hin", "Hindi"],
  ["mar", "Marathi"],
  ["guj", "Gujarati"],
  ["spa", "Spanish"],
  ["fra", "French"],
  ["deu", "German"],
];

export default function OcrMode({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-xs text-neutral-300">
      Scan language or style
      <select className="mt-1 w-full rounded border border-neutral-600 bg-neutral-900 px-2 py-2 text-sm text-white"
        value={value} onChange={e => onChange(e.target.value)}>
        {modes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {value === "handwriting" && (
        <span className="mt-1 block text-neutral-400">Use clear, single-column notes. Check names and numbers.</span>
      )}
    </label>
  );
}
