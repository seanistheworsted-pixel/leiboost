"use client";

import { useState } from "react";

export default function AmountPicker({ presets, min, max, initial }: { presets: number[]; min: number; max: number; initial?: number }) {
  const [value, setValue] = useState<string>(initial ? String(initial) : "");
  return (
    <div>
      <p className="text-sm font-medium">Choose an amount</p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {presets.filter((v) => v >= min && v <= max).map((v) => (
          <button
            type="button"
            key={v}
            onClick={() => setValue(String(v))}
            className={`rounded-lg border py-2 text-center text-sm ${value === String(v) ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 hover:border-neutral-900"}`}
          >
            ₱{v.toLocaleString("en-PH")}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-medium"><span className="block">Amount (₱)</span>
        <input
          name="amount"
          type="number"
          min={min}
          max={max}
          step={1}
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={`${min}–${max.toLocaleString("en-PH")}`}
          className="mt-1.5 block w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-neutral-900 sm:w-60"
        />
      </label>
    </div>
  );
}
