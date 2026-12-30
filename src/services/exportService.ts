/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportTableData {
  title: string;
  subtitle?: string;
  eventName?: string;
  filename: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  orientation?: 'portrait' | 'landscape';
}

/**
 * Export data to an Excel (.xlsx) spreadsheet
 */
export const exportToExcel = (data: ExportTableData) => {
  const wb = XLSX.utils.book_new();

  // Create header rows with event metadata
  const sanitizedRows = data.rows.map((row) =>
    row.map((cell) => (cell !== null && cell !== undefined ? cell : '-'))
  );

  const sheetData: (string | number)[][] = [
    [data.title],
    [data.subtitle || 'Laporan Sistem Weddora'],
    [data.eventName ? `Acara: ${data.eventName}` : ''],
    [`Tanggal Ekspor: ${new Date().toLocaleString('id-ID')}`],
    [], // Empty row
    data.headers,
    ...sanitizedRows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  // Auto-fit column widths based on max content length
  const colWidths = data.headers.map((header, colIdx) => {
    let maxLen = header.length;
    data.rows.forEach((row) => {
      const val = row[colIdx];
      if (val !== undefined && val !== null) {
        maxLen = Math.max(maxLen, String(val).length);
      }
    });
    return { wch: Math.min(Math.max(maxLen + 3, 10), 45) };
  });

  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, `${data.filename}.xlsx`);
};

/**
 * Export data to a styled PDF document
 */
export const exportToPdf = (data: ExportTableData) => {
  const orientation = data.orientation || (data.headers.length > 6 ? 'landscape' : 'portrait');
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header banner / title block in Weddora Maroon
  doc.setFillColor(136, 19, 55); // #881337
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Weddora Branding Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Weddora - ' + data.title, 14, 12);

  // Subtitle / Event name
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const subText = [
    data.subtitle || 'Sistem Manajemen Buku Tamu Digital',
    data.eventName ? `Acara: ${data.eventName}` : '',
    `Diekspor: ${new Date().toLocaleString('id-ID')}`,
  ]
    .filter(Boolean)
    .join('  •  ');

  doc.text(subText, 14, 19);

  // Prepare string table body for autoTable
  const pdfBody = data.rows.map((row) =>
    row.map((val) => (val !== null && val !== undefined ? String(val) : '-'))
  );

  // Render Data Table using jspdf-autotable
  autoTable(doc, {
    startY: 30,
    head: [data.headers],
    body: pdfBody,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [38, 38, 38],
      font: 'helvetica',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [136, 19, 55], // Maroon
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [252, 250, 249],
    },
    margin: { top: 30, right: 12, bottom: 15, left: 12 },
    didDrawPage: (pageData) => {
      // Footer page numbering
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 140);
      const footerText = `Halaman ${pageData.pageNumber}  •  Weddora Digital Guestbook System`;
      doc.text(footerText, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, {
        align: 'center',
      });
    },
  });

  doc.save(`${data.filename}.pdf`);
};
