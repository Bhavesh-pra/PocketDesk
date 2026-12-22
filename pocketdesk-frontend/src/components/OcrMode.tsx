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
    <label className="block text-xs font-medium text-[#5A6275]">
      Scan language or style
      <select
        className="mt-1.5 w-full rounded-lg border border-[#E4E1D8] bg-[#F7F6F2] px-2.5 py-2 text-sm text-[#141824] focus:border-[#2347D9] focus:outline-none"
        value={value}
        onChange={e => onChange(e.target.value)}
      >
        {modes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {value === "handwriting" && (
        <span className="mt-1.5 block text-[#5A6275]">Use clear, single-column notes. Check names and numbers.</span>
      )}
    </label>
  );
}
