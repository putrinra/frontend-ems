// frontend-ems/src/pages/user-management/userManagementUtils.js
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import dayjs from "dayjs";
import { message } from "antd";

export const PAGE_SIZE = 10;

export const EMPTY_USER_FORM = {
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
  role: "viewer",
};

export function parseLastActive(value) {
  if (!value || value === "-") {
    return Number.NEGATIVE_INFINITY;
  }

  const normalized = String(value).trim().toLowerCase();
  if (!normalized || normalized === "never") {
    return Number.NEGATIVE_INFINITY;
  }

  if (normalized === "< 1 minute") {
    return Date.now() - 30 * 1000;
  }

  const relativeMatch = normalized.match(
    /^(\d+)\s+(minute|minutes|hour|hours|day|days)$/,
  );
  if (relativeMatch) {
    const amount = Number(relativeMatch[1]);
    const unit = relativeMatch[2];
    const multipliers = {
      minute: 60 * 1000,
      minutes: 60 * 1000,
      hour: 60 * 60 * 1000,
      hours: 60 * 60 * 1000,
      day: 24 * 60 * 60 * 1000,
      days: 24 * 60 * 60 * 1000,
    };
    return Date.now() - amount * multipliers[unit];
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

export function formatLastActive(value) {
  if (!value || value === "-") {
    return "Never";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value);
  }

  const datePart = parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = parsed.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} ${timePart}`;
}

export const exportToExcelUniversal = async (
  data,
  columns,
  sheetName = "Data",
  fileNamePrefix = "Export",
) => {
  if (!data || data.length === 0) {
    message.warning("No data available for export!");
    return;
  }
  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);

    worksheet.columns = columns;
    data.forEach((d) => worksheet.addRow(d));

    const headerRow = worksheet.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1677FF" },
      };
      cell.font = { color: { argb: "FFFFFFFF" }, bold: true };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.eachCell((cell) => {
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };
          if (typeof cell.value === "number") {
            cell.numFmt = "#,##0.00";
            cell.alignment = { horizontal: "right" };
          }
        });
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `${fileNamePrefix}_${dayjs().format("YYYYMMDD_HHmm")}.xlsx`,
    );
    message.success(`${fileNamePrefix} exported successfully!`);
  } catch (error) {
    console.error("Export Excel Error:", error);
    message.error("Failed to export Excel file.");
  }
};

export const exportToCsvUniversal = (
  data,
  columns,
  fileNamePrefix = "Export",
) => {
  if (!data || data.length === 0) {
    message.warning("No data to export!");
    return;
  }
  const headers = columns.map((c) => c.header).join(",");
  const rows = data.map((row) => columns.map((c) => row[c.key] || 0).join(","));
  const csv = `data:text/csv;charset=utf-8,${headers}\n${rows.join("\n")}`;

  const link = document.createElement("a");
  link.setAttribute("href", encodeURI(csv));
  link.setAttribute(
    "download",
    `${fileNamePrefix}_${dayjs().format("YYYYMMDD_HHmm")}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  message.success(`${fileNamePrefix} exported successfully!`);
};
