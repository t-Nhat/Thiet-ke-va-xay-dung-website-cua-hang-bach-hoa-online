// Genuine multi-sheet Excel (.xlsx) & CSV report exporter for Cửa Hàng Bách Hóa Online (FR10)

const PAYMENT_METHOD_LABELS = {
  cod: "Tiền mặt (COD)",
  vietqr: "Chuyển khoản VietQR",
  vnpay: "VNPay Sandbox",
  momo: "Ví MoMo Sandbox",
};

const PAYMENT_STATUS_LABELS = {
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
};

const ORDER_STATUS_LABELS = {
  pending: "Tiếp nhận đơn",
  preparing: "Đang soạn hàng",
  photo_sent: "Đã xuất kho",
  delivering: "Đang giao hàng",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

function escapeXml(str) {
  return String(str ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colIndexToLetters(idx) {
  let letters = "";
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function buildWorksheetXml(rows, colWidths = []) {
  const colsXml =
    colWidths.length > 0
      ? `<cols>${colWidths
          .map(
            (w, idx) =>
              `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
          )
          .join("")}</cols>`
      : "";

  const sheetRows = rows
    .map((row, rIdx) => {
      const cellsXml = row
        .map((cell, cIdx) => {
          const ref = `${colIndexToLetters(cIdx)}${rIdx + 1}`;
          if (cell === null || cell === undefined) return "";
          if (typeof cell === "object" && cell !== null && "v" in cell) {
            const style = cell.s !== undefined ? ` s="${cell.s}"` : "";
            if (typeof cell.v === "number" && Number.isFinite(cell.v)) {
              return `<c r="${ref}"${style}><v>${cell.v}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"${style}><is><t>${escapeXml(cell.v)}</t></is></c>`;
          }
          if (typeof cell === "number" && Number.isFinite(cell)) {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

// CRC32 table for valid ZIP container
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoredZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.content === "string" ? encoder.encode(file.content) : file.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra length
    new Uint8Array(lh, 30).set(nameBytes);

    localParts.push(new Uint8Array(lh), dataBytes);

    // Central directory header (46 bytes + name)
    const ch = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(ch, 46).set(nameBytes);

    centralParts.push(new Uint8Array(ch));
    offset += 30 + nameBytes.length + size;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const allParts = [...localParts, ...centralParts, new Uint8Array(eocd)];
  const totalLen = allParts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of allParts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

export function createXlsxBytes({ orders, dateFrom, dateTo }) {
  const validOrders = orders.filter((o) => o.orderStatus !== "cancelled");
  const totalRevenue = validOrders.reduce((s, o) => s + (o.total || 0), 0);
  const paidRevenue = validOrders
    .filter((o) => o.paymentStatus === "paid")
    .reduce((s, o) => s + (o.total || 0), 0);
  const codPendingRevenue = validOrders
    .filter((o) => o.paymentStatus !== "paid")
    .reduce((s, o) => s + (o.total || 0), 0);
  const totalDiscount = validOrders.reduce((s, o) => s + (o.discount || 0), 0);
  const totalShipping = validOrders.reduce((s, o) => s + (o.shippingFee || 0), 0);
  const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

  const rangeLabel =
    dateFrom || dateTo
      ? `Từ ${dateFrom || "đầu kỳ"} đến ${dateTo || "hiện tại"}`
      : "Toàn bộ thời gian";

  // Payment breakdown
  const paymentMethods = ["cod", "vietqr", "vnpay", "momo"];
  const paymentSummaryRows = paymentMethods.map((m) => {
    const matched = validOrders.filter((o) => o.paymentMethod === m);
    const rev = matched.reduce((s, o) => s + (o.total || 0), 0);
    return [
      { v: PAYMENT_METHOD_LABELS[m] || m, s: 0 },
      { v: matched.length, s: 0 },
      { v: rev, s: 2 },
      { v: totalRevenue > 0 ? `${Math.round((rev / totalRevenue) * 100)}%` : "0%", s: 0 },
    ];
  });

  // Top products
  const salesMap = new Map();
  validOrders.forEach((o) => {
    o.items?.forEach((item) => {
      if (!item.product) return;
      const key = item.product.id || item.product._id || item.product.name;
      const cur = salesMap.get(key) || {
        name: item.product.name,
        category: item.product.category || "",
        unit: item.product.unit || "Gói",
        sold: 0,
        revenue: 0,
      };
      cur.sold += item.quantity || 1;
      cur.revenue += (item.quantity || 1) * (item.product.price || 0);
      salesMap.set(key, cur);
    });
  });
  const topProducts = Array.from(salesMap.values()).sort((a, b) => b.revenue - a.revenue);

  // Sheet 1: Summary
  const sheet1Rows = [
    [{ v: "BÁO CÁO THỐNG KÊ DOANH THU - CỬA HÀNG BÁCH HÓA ONLINE", s: 3 }],
    [{ v: `Khoảng thời gian: ${rangeLabel}`, s: 0 }, { v: `Ngày xuất: ${new Date().toLocaleString("vi-VN")}`, s: 0 }],
    [],
    [{ v: "CHỈ TIÊU TỔNG HỢP", s: 1 }, { v: "GIÁ TRỊ", s: 1 }, { v: "GHI CHÚ", s: 1 }],
    [{ v: "Tổng số đơn hàng (gồm đơn hủy)", s: 0 }, { v: orders.length, s: 0 }, { v: "Tất cả trạng thái", s: 0 }],
    [{ v: "Số đơn hợp lệ", s: 0 }, { v: validOrders.length, s: 0 }, { v: "Không tính đơn đã hủy", s: 0 }],
    [{ v: "Số đơn đã hủy", s: 0 }, { v: orders.length - validOrders.length, s: 0 }, { v: "Đã hoàn tồn kho", s: 0 }],
    [{ v: "Tổng doanh thu (VND)", s: 1 }, { v: totalRevenue, s: 2 }, { v: "Đã trừ voucher, gồm phí ship", s: 0 }],
    [{ v: "Doanh thu đã thanh toán (VND)", s: 0 }, { v: paidRevenue, s: 2 }, { v: "VietQR / VNPay / MoMo / COD hoàn thành", s: 0 }],
    [{ v: "Doanh thu COD chờ thu (VND)", s: 0 }, { v: codPendingRevenue, s: 2 }, { v: "Chờ shipper thu hộ", s: 0 }],
    [{ v: "Giá trị trung bình / đơn (VND)", s: 0 }, { v: avgOrderValue, s: 2 }, { v: "", s: 0 }],
    [{ v: "Tổng tiền giảm Voucher (VND)", s: 0 }, { v: totalDiscount, s: 2 }, { v: "", s: 0 }],
    [{ v: "Tổng phí vận chuyển (VND)", s: 0 }, { v: totalShipping, s: 2 }, { v: "", s: 0 }],
    [],
    [{ v: "PHÂN BỔ THEO PHƯƠNG THỨC THANH TOÁN", s: 3 }],
    [{ v: "Phương thức", s: 1 }, { v: "Số đơn", s: 1 }, { v: "Doanh thu (VND)", s: 1 }, { v: "Tỷ trọng", s: 1 }],
    ...paymentSummaryRows,
  ];

  // Sheet 2: Orders Detail
  const sheet2Header = [
    "STT",
    "Mã đơn hàng",
    "Ngày đặt",
    "Khách hàng",
    "Số điện thoại",
    "Địa chỉ giao",
    "Sản phẩm",
    "Tạm tính (VND)",
    "Mã Voucher",
    "Giảm giá (VND)",
    "Phí ship (VND)",
    "Tổng thanh toán (VND)",
    "Phương thức TT",
    "Trạng thái TT",
    "Mã GD cổng TT",
    "Trạng thái đơn",
    "Điểm CRM",
  ].map((h) => ({ v: h, s: 1 }));

  const sheet2Body = orders.map((o, idx) => {
    const itemsDesc = (o.items || [])
      .map((it) => `${it.product?.name || "SP"} (x${it.quantity || 1})`)
      .join("; ");
    return [
      idx + 1,
      o.code || "",
      o.createdAt ? new Date(o.createdAt).toLocaleString("vi-VN") : "",
      o.recipientInfo?.recipientName || "",
      o.recipientInfo?.recipientPhone || "",
      `${o.recipientInfo?.recipientAddress || ""} ${o.recipientInfo?.recipientCity || ""}`.trim(),
      itemsDesc,
      { v: Number(o.subtotal || o.total || 0), s: 2 },
      o.voucherCode || "",
      { v: Number(o.discount || 0), s: 2 },
      { v: Number(o.shippingFee || 0), s: 2 },
      { v: Number(o.total || 0), s: 2 },
      PAYMENT_METHOD_LABELS[o.paymentMethod] || o.paymentMethod || "",
      PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus || "",
      o.paymentTransactionId || "",
      ORDER_STATUS_LABELS[o.orderStatus] || o.orderStatus || "",
      Number(o.pointsEarned || (o.orderStatus === "completed" ? Math.floor((o.total || 0) / 1000) : 0)),
    ];
  });

  const sheet2Rows = [
    [{ v: `DANH SÁCH CHI TIẾT ĐƠN HÀNG (${rangeLabel})`, s: 3 }],
    [],
    sheet2Header,
    ...sheet2Body,
  ];

  // Sheet 3: Top Products
  const sheet3Header = [
    "STT",
    "Tên sản phẩm",
    "Ngành hàng",
    "Đơn vị tính",
    "Số lượng đã bán",
    "Doanh thu (VND)",
  ].map((h) => ({ v: h, s: 1 }));

  const sheet3Body = topProducts.map((p, idx) => [
    idx + 1,
    p.name,
    p.category,
    p.unit,
    p.sold,
    { v: Number(p.revenue || 0), s: 2 },
  ]);

  const sheet3Rows = [
    [{ v: `TOP SẢN PHẨM BÁN CHẠY (${rangeLabel})`, s: 3 }],
    [],
    sheet3Header,
    ...sheet3Body,
  ];

  const sheet1Xml = buildWorksheetXml(sheet1Rows, [38, 22, 36, 14]);
  const sheet2Xml = buildWorksheetXml(sheet2Rows, [
    6, 16, 20, 22, 15, 36, 42, 16, 14, 15, 14, 18, 20, 16, 22, 16, 10,
  ]);
  const sheet3Xml = buildWorksheetXml(sheet3Rows, [6, 38, 26, 14, 18, 20]);

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0"/>
  </numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF1B7DAE"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1B7DAE"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Tong Quan Doanh Thu" sheetId="1" r:id="rId1"/>
    <sheet name="Chi Tiet Don Hang" sheetId="2" r:id="rId2"/>
    <sheet name="Top San Pham" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildStoredZip([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: relsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: stylesXml },
    { name: "xl/worksheets/sheet1.xml", content: sheet1Xml },
    { name: "xl/worksheets/sheet2.xml", content: sheet2Xml },
    { name: "xl/worksheets/sheet3.xml", content: sheet3Xml },
  ]);
}

export function downloadExcelReport({ orders, dateFrom, dateTo }) {
  const bytes = createXlsxBytes({ orders, dateFrom, dateTo });
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = dateFrom || dateTo ? `_${dateFrom || "tu"}_${dateTo || "den"}` : "";
  link.href = url;
  link.download = `Bao_Cao_Doanh_Thu_Bach_Hoa_Online_${stamp}${suffix}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCsvReport({ orders, dateFrom, dateTo }) {
  const headers = [
    "STT",
    "Mã đơn hàng",
    "Ngày đặt",
    "Khách hàng",
    "SĐT",
    "Địa chỉ",
    "Sản phẩm",
    "Tạm tính",
    "Mã Voucher",
    "Giảm giá",
    "Phí vận chuyển",
    "Tổng thanh toán",
    "Phương thức TT",
    "Trạng thái TT",
    "Mã GD",
    "Trạng thái đơn",
    "Điểm CRM",
  ];

  const escapeCsv = (v) => {
    const s = String(v ?? "").replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = orders.map((o, idx) => {
    const itemsDesc = (o.items || [])
      .map((it) => `${it.product?.name || "SP"} (x${it.quantity || 1})`)
      .join("; ");
    return [
      idx + 1,
      o.code || "",
      o.createdAt ? new Date(o.createdAt).toLocaleString("vi-VN") : "",
      o.recipientInfo?.recipientName || "",
      o.recipientInfo?.recipientPhone || "",
      `${o.recipientInfo?.recipientAddress || ""} ${o.recipientInfo?.recipientCity || ""}`.trim(),
      itemsDesc,
      o.subtotal || o.total || 0,
      o.voucherCode || "",
      o.discount || 0,
      o.shippingFee || 0,
      o.total || 0,
      PAYMENT_METHOD_LABELS[o.paymentMethod] || o.paymentMethod || "",
      PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus || "",
      o.paymentTransactionId || "",
      ORDER_STATUS_LABELS[o.orderStatus] || o.orderStatus || "",
      o.pointsEarned || (o.orderStatus === "completed" ? Math.floor((o.total || 0) / 1000) : 0),
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = dateFrom || dateTo ? `_${dateFrom || "tu"}_${dateTo || "den"}` : "";
  link.href = url;
  link.download = `Bao_Cao_Don_Hang_Bach_Hoa_Online_${stamp}${suffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
