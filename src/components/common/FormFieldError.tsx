/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle } from 'lucide-react';

interface FormFieldErrorProps {
  error?: string | null;
  className?: string;
}

export const FormFieldError: React.FC<FormFieldErrorProps> = ({ error, className = '' }) => {
  if (!error) return null;

  return (
    <div
      role="alert"
      className={`invalid-feedback flex items-start gap-1.5 mt-1 text-xs text-rose-600 font-medium ${className}`}
    >
      <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-rose-600" />
      <span className="leading-tight">{error}</span>
    </div>
  );
};
