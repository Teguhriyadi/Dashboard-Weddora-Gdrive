/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileSpreadsheet, FileText } from 'lucide-react';

interface ExportButtonsProps {
  onExportExcel: () => void;
  onExportPdf: () => void;
  disabled?: boolean;
  label?: string;
}

export const ExportButtons: React.FC<ExportButtonsProps> = ({
  onExportExcel,
  onExportPdf,
  disabled = false,
  label = 'Export Data',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 hover:border-stone-400 hover:bg-stone-50 text-stone-700 text-xs font-bold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Download className="w-4 h-4 text-stone-600" />
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 sm:right-auto sm:left-0 mt-1.5 w-56 rounded-xl bg-white border border-stone-200 shadow-lg py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1.5 border-b border-stone-100 text-[10px] font-bold text-stone-400 uppercase tracking-wider">
            Format Dokumen Ekspor
          </div>

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onExportExcel();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-stone-700 hover:bg-emerald-50 hover:text-emerald-900 transition-colors cursor-pointer group"
          >
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 group-hover:bg-emerald-200 transition-colors">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <span className="block font-bold text-stone-900 group-hover:text-emerald-950">
                Export ke Excel
              </span>
              <span className="block text-[11px] text-stone-400 font-normal">
                Format spreadsheet (.xlsx)
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onExportPdf();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-stone-700 hover:bg-rose-50 hover:text-rose-900 transition-colors cursor-pointer group"
          >
            <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-900 flex items-center justify-center shrink-0 group-hover:bg-rose-200 transition-colors">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <span className="block font-bold text-stone-900 group-hover:text-rose-950">
                Export ke PDF
              </span>
              <span className="block text-[11px] text-stone-400 font-normal">
                Dokumen siap cetak (.pdf)
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
