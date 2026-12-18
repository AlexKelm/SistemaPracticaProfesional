const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");

const REPORTS = {
  ordenes: {
    title: "Reporte de órdenes de servicio",
    columns: [
      ["id", "Orden"],
      ["fecha_creacion", "Creada"],
      ["fecha_servicio", "Servicio"],
      ["fecha_completado", "Completada"],
      ["razon_social", "Cliente"],
      ["tecnico_nombre", "Empleado"],
      ["tipo_servicio_detalle", "Tipo de servicio"],
      ["estado", "Estado"],
      ["prioridad", "Prioridad"],
      ["costo", "Costo"],
      ["reclamo_detalles", "Reclamo"],
      ["cantidad_visitas", "Visitas"]
    ],
    metrics: [
      ["cantidad_ordenes", "Órdenes filtradas"],
      ["promedio_resolucion_dias", "Resolución promedio (días)"],
      ["ingresos_totales", "Ingresos totales"],
      ["promedio_por_orden", "Promedio por orden"],
      ["tasa_reclamos", "Tasa de reclamos"]
    ]
  },
  clientes: {
    title: "Reporte de clientes",
    columns: [
      ["razon_social", "Razón social"],
      ["nombre_completo", "Contacto"],
      ["cuit", "CUIT"],
      ["activo", "Estado"],
      ["cantidad_ordenes", "Órdenes solicitadas"],
      ["total_facturado", "Facturado (completadas)"],
      ["servicio_mas_solicitado", "Servicio más solicitado"],
      ["cantidad_reclamos", "Reclamos"],
      ["historial_reclamos", "Historial de reclamos"],
      ["ultimo_servicio", "Último servicio"]
    ],
    metrics: [
      ["cantidad_clientes", "Clientes encontrados"],
      ["cantidad_ordenes", "Órdenes solicitadas"],
      ["total_facturado", "Facturado en órdenes completadas"],
      ["cantidad_reclamos", "Reclamos vinculados"]
    ]
  },
  tecnicos: {
    title: "Reporte de empleados (técnicos)",
    columns: [
      ["tecnico_nombre", "Empleado"],
      ["ordenes_asignadas", "Órdenes asignadas"],
      ["ordenes_completadas", "Órdenes completadas"],
      ["tasa_cumplimiento", "Cumplimiento"],
      ["visitas_realizadas", "Visitas realizadas"],
      ["promedio_visitas_por_orden", "Visitas por orden completada"],
      ["horas_trabajadas", "Horas en campo"],
      ["duracion_promedio_visita_minutos", "Minutos por visita"],
      ["reclamos_recibidos", "Reclamos"]
    ],
    metrics: [
      ["ordenes_asignadas", "Órdenes asignadas"],
      ["ordenes_completadas", "Órdenes completadas"],
      ["visitas_realizadas", "Visitas realizadas"],
      ["horas_trabajadas", "Horas en campo"],
      ["reclamos_recibidos", "Reclamos recibidos"]
    ]
  }
};

const FILTER_LABELS = {
  desde: "Desde",
  hasta: "Hasta",
  campoFecha: "Período según",
  estado: "Estado",
  prioridad: "Prioridad",
  tipoServicioId: "Tipo de servicio (ID)",
  reclamo: "Reclamos",
  costoMin: "Costo mínimo",
  costoMax: "Costo máximo",
  tecnicoId: "Técnico (ID)",
  buscar: "Búsqueda",
  activo: "Estado del cliente",
  clienteId: "Cliente (ID)",
  minOrdenes: "Mínimo de órdenes"
};

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}

function getRowValue(row, key) {
  if (key === "nombre_completo") {
    return [row.nombre, row.apellido].filter(Boolean).join(" ") || null;
  }
  if (key === "activo" && row[key] !== null && row[key] !== undefined) {
    return Number(row[key]) === 1 ? "Activo" : "Inactivo";
  }
  if (key === "estado" && row[key] === "completada") return "Finalizada";
  return row[key];
}

function getFilterSummary(filters) {
  return Object.entries(filters)
    .filter(([key, value]) => key !== "tipo" && value !== null && value !== "")
    .map(([key, value]) => `${FILTER_LABELS[key] || key}: ${displayValue(value)}`)
    .join(" | ") || "Sin filtros adicionales";
}

function generateExcel(report) {
  const definition = REPORTS[report.tipo];
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Sistema de gestión";
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet("Reporte");
  const columnCount = definition.columns.length;

  worksheet.mergeCells(1, 1, 1, columnCount);
  worksheet.getCell(1, 1).value = definition.title;
  worksheet.getCell(1, 1).font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
  worksheet.getCell(1, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
  worksheet.addRow(["Generado", new Date().toLocaleString("es-AR")]);
  worksheet.addRow(["Filtros", getFilterSummary(report.filtros)]);
  worksheet.addRow([]);

  worksheet.mergeCells(5, 1, 5, columnCount);
  worksheet.getCell(5, 1).value = "Resumen";
  worksheet.getCell(5, 1).font = { bold: true };
  for (const [key, label] of definition.metrics) {
    worksheet.addRow([label, report.metricas[key] ?? 0]);
  }
  worksheet.addRow([]);
  const headerRow = worksheet.addRow(definition.columns.map(([, label]) => label));
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4472C4" } };

  report.datos.forEach((item) => {
    worksheet.addRow(definition.columns.map(([key]) => getRowValue(item, key) ?? ""));
  });

  worksheet.autoFilter = {
    from: { row: headerRow.number, column: 1 },
    to: { row: Math.max(headerRow.number, worksheet.rowCount), column: columnCount }
  };
  worksheet.views = [{ state: "frozen", ySplit: headerRow.number }];
  worksheet.columns = definition.columns.map(([, label], columnIndex) => ({
    width: Math.min(36, Math.max(14, label.length + 2, ...report.datos.map((item) => {
      const value = getRowValue(item, definition.columns[columnIndex][0]);
      return value ? String(value).length + 2 : 0;
    })))
  }));
  return workbook.xlsx.writeBuffer();
}

function generatePdf(report) {
  const definition = REPORTS[report.tipo];
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 42 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;
    const ensureSpace = (height) => {
      if (doc.y + height > bottom()) doc.addPage();
    };

    doc.font("Helvetica-Bold").fontSize(18).text(definition.title);
    doc.moveDown(0.4);
    doc.font("Helvetica").fontSize(9).text(`Generado: ${new Date().toLocaleString("es-AR")}`);
    doc.text(`Filtros: ${getFilterSummary(report.filtros)}`, { width: pageWidth });
    doc.moveDown(0.8);

    doc.font("Helvetica-Bold").fontSize(12).text("Resumen");
    doc.font("Helvetica").fontSize(9);
    definition.metrics.forEach(([key, label]) => {
      doc.text(`${label}: ${displayValue(report.metricas[key])}`);
    });
    doc.moveDown(0.8);

    if (report.datos.length === 0) {
      doc.text("No hay datos para los filtros seleccionados.");
    } else {
      report.datos.forEach((item, index) => {
        const titleKey = report.tipo === "ordenes" ? "id"
          : report.tipo === "clientes" ? "razon_social" : "tecnico_nombre";
        const recordTitle = getRowValue(item, titleKey) || `Registro ${index + 1}`;
        ensureSpace(22);
        doc.font("Helvetica-Bold").fontSize(10).text(`${index + 1}. ${displayValue(recordTitle)}`);
        doc.font("Helvetica").fontSize(8);
        definition.columns.forEach(([key, label]) => {
          const value = displayValue(getRowValue(item, key));
          const line = `${label}: ${value}`;
          const height = doc.heightOfString(line, { width: pageWidth - 10, fontSize: 8 });
          ensureSpace(height + 3);
          doc.text(line, { width: pageWidth - 10, indent: 10 });
        });
        doc.moveDown(0.5);
      });
    }

    doc.end();
  });
}

module.exports = { generateExcel, generatePdf };
