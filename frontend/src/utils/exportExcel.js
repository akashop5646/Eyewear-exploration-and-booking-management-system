import * as XLSX from "xlsx";

export const exportRowsToExcel = ({ rows, fileName, sheetName = "Report" }) => {
  if (!Array.isArray(rows) || rows.length === 0) {
    alert("No data available to export.");
    return;
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
};
