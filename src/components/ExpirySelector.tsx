"use client";

import React, { useState } from "react";

export interface ExpiryOption {
  id: string;
  label: string;
  description: string;
  seconds: number;
}

export const PRESETS: ExpiryOption[] = [
  { id: "10m", label: "10m", description: "Quick", seconds: 10 * 60 },
  { id: "1h", label: "1h", description: "Brief", seconds: 60 * 60 },
  { id: "6h", label: "6h", description: "Session", seconds: 6 * 60 * 60 },
  { id: "24h", label: "24h", description: "Default", seconds: 24 * 60 * 60 },
  { id: "3d", label: "3d", description: "Extended", seconds: 3 * 24 * 60 * 60 },
  { id: "7d", label: "7d", description: "Maximum", seconds: 7 * 24 * 60 * 60 },
];

interface ExpirySelectorProps {
  selectedDuration: string | number;
  onChange: (duration: string | number) => void;
  disabled?: boolean;
}

export function ExpirySelector({
  selectedDuration,
  onChange,
  disabled = false,
}: ExpirySelectorProps) {
  const [isCustom, setIsCustom] = useState(false);
  const [customValue, setCustomValue] = useState("12");
  const [customUnit, setCustomUnit] = useState<"hours" | "days">("hours");

  const handlePresetSelect = (presetId: string) => {
    setIsCustom(false);
    onChange(presetId);
  };

  const handleCustomChange = (val: string, unit: "hours" | "days") => {
    setCustomValue(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      const multiplier = unit === "hours" ? 3600 : 86400;
      const seconds = Math.min(Math.max(Math.floor(num * multiplier), 300), 604800);
      onChange(seconds);
    }
  };

  return (
    <div className="lab-surface-paper lab-card-soft p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 font-lab-mono text-[12px] leading-[20px]">
        <span className="font-medium">/Expiry</span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setIsCustom(!isCustom);
            if (!isCustom) {
              handleCustomChange(customValue, customUnit);
            } else {
              onChange("24h");
            }
          }}
          className="underline underline-offset-4 hover:opacity-70 transition-opacity cursor-pointer disabled:opacity-40"
        >
          {isCustom ? "/presets" : "/custom"}
        </button>
      </div>

      {!isCustom ? (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-[4px]">
          {PRESETS.map((preset) => {
            const isSelected = selectedDuration === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => handlePresetSelect(preset.id)}
                className={`h-[48px] px-2 rounded-[8px] flex flex-col items-center justify-center font-lab-mono transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isSelected
                    ? "bg-[var(--card)] text-[var(--card-fg)]"
                    : "bg-transparent text-[var(--paper-fg)] shadow-[inset_0_0_0_1px_rgba(30,27,24,0.22)] hover:shadow-[inset_0_0_0_1px_#1e1b18,inset_0_0_0_999px_rgba(30,27,24,0.06)]"
                }`}
              >
                <span className="text-[14px] leading-[16px] tabular-nums">{preset.label}</span>
                <span className="text-[10px] leading-[14px] opacity-80">{preset.description}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-[4px] font-lab-mono">
          <input
            type="number"
            min="1"
            max={customUnit === "hours" ? "168" : "7"}
            value={customValue}
            disabled={disabled}
            onChange={(e) => {
              setCustomValue(e.target.value);
              handleCustomChange(e.target.value, customUnit);
            }}
            className="w-24 h-[40px] px-3 rounded-[8px] bg-transparent text-[var(--paper-fg)] shadow-[inset_0_0_0_1px_#1e1b18] text-[14px] text-center tabular-nums focus:outline-none"
          />
          <select
            value={customUnit}
            disabled={disabled}
            onChange={(e) => {
              const unit = e.target.value as "hours" | "days";
              setCustomUnit(unit);
              handleCustomChange(customValue, unit);
            }}
            className="h-[40px] px-3 rounded-[8px] bg-[var(--card)] text-[var(--card-fg)] text-[14px] cursor-pointer focus:outline-none"
          >
            <option value="hours">hours</option>
            <option value="days">days</option>
          </select>
          <span className="text-[12px] ml-2">5 min min · 7 days max</span>
        </div>
      )}
    </div>
  );
}
