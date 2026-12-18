const reportColumns = {
  ordenes: [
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
  tecnicos: [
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
  clientes: [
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
  ]
};

const serviceOptions = [];
const technicianOptions = [];
const clientOptions = [];
let loadingOptions = false;
let clientOptionsLoaded = false;
let lastReportParams = null;
let previousReportType = "ordenes";

function localDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createField(labelText, name, type, options) {
  const label = document.createElement("label");
  label.appendChild(document.createTextNode(labelText));
  let input;
  if (type === "select") {
    input = document.createElement("select");
    options.forEach(([value, text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      input.appendChild(option);
    });
  } else {
    input = document.createElement("input");
    input.type = type;
    if (type === "number") {
      input.min = "0";
      input.step = name === "minOrdenes" ? "1" : "0.01";
    }
  }
  input.name = name;
  label.appendChild(input);
  return label;
}

function addField(container, label, name, type, options) {
  container.appendChild(createField(label, name, type, options));
}

async function loadOptions(url, target, key, labelKey, formatLabel) {
  const response = await fetchWithAuth(url);
  if (!response || !response.ok) {
    throw new Error(`No se pudieron cargar las opciones de ${labelKey}.`);
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(`La respuesta de ${labelKey} no es válida.`);
  }
  target.splice(0, target.length, ...data.map((item) => [
    String(item[key]),
    formatLabel ? formatLabel(item) : item[labelKey]
  ]));
}

async function loadClients() {
  const response = await fetchWithAuth("/api/clientes");
  if (!response || !response.ok) {
    throw new Error("No se pudieron cargar las opciones de clientes.");
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("La respuesta de clientes no es válida.");
  }
  clientOptions.splice(0, clientOptions.length, ...data);
  clientOptionsLoaded = true;
}

function clientLabel(client) {
  const contact = [client.nombre, client.apellido].filter(Boolean).join(" ");
  return [client.razon_social, contact, client.cuit].filter(Boolean).join(" — ");
}

function updateClientMatches(clearSelection) {
  const search = document.getElementById("clientSearch");
  const selector = document.getElementById("clientSelector");
  const status = document.getElementById("clientSearchStatus");
  if (!search || !selector || !status) return;

  const query = search.value.trim().toLocaleLowerCase("es");
  const matches = clientOptions.filter((client) => {
    const searchableText = [
      client.razon_social,
      client.nombre,
      client.apellido,
      client.cuit
    ].filter(Boolean).join(" ").toLocaleLowerCase("es");
    return !query || searchableText.includes(query);
  });
  const previousSelection = clearSelection ? "" : selector.value;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = query ? "Seleccioná un cliente" : "Todos los clientes";
  selector.replaceChildren(placeholder);

  matches.forEach((client) => {
    const option = document.createElement("option");
    option.value = String(client.id);
    option.textContent = clientLabel(client);
    selector.appendChild(option);
  });
  if (matches.some((client) => String(client.id) === previousSelection)) {
    selector.value = previousSelection;
  }

  if (query && matches.length === 0) {
    status.textContent = "No se encontraron clientes coincidentes.";
  } else if (query) {
    status.textContent = `${matches.length} coincidencia${matches.length === 1 ? "" : "s"}. Seleccioná el cliente que querés incluir.`;
  } else {
    status.textContent = "Buscá por nombre, razón social o CUIT, o seleccioná un cliente de la lista.";
  }
  if (selector.value) {
    const selectedClient = matches.find((client) => String(client.id) === selector.value);
    status.textContent = `Reporte limitado a: ${clientLabel(selectedClient)}.`;
  }
}

async function renderSpecificFilters() {
  const type = document.getElementById("reportType").value;
  const container = document.getElementById("reportSpecificFilters");
  const form = document.getElementById("reportFilters");
  const errorMessage = document.getElementById("reportError");
  container.replaceChildren();
  form.dataset.optionsReady = "true";
  errorMessage.hidden = true;

  try {
    if (type === "ordenes" || type === "tecnicos") {
      if (!serviceOptions.length && !loadingOptions) {
        loadingOptions = true;
        try {
          await loadOptions("/api/tipo-servicio", serviceOptions, "id", "detalle");
        } finally {
          loadingOptions = false;
        }
      }
    }
    if (type === "tecnicos" && !technicianOptions.length && !loadingOptions) {
      loadingOptions = true;
      try {
        await loadOptions(
          "/api/tecnicos",
          technicianOptions,
          "id_tecnico",
          "nombre",
          (technician) => `${technician.nombre} ${technician.apellido}`.trim()
        );
      } finally {
        loadingOptions = false;
      }
    }
    if (type === "clientes" && !clientOptionsLoaded) {
      await loadClients();
    }

    if (type === "ordenes") {
      addField(container, "Filtrar fechas por", "campoFecha", "select", [
        ["fecha_creacion", "Creación de la orden"],
        ["fecha_servicio", "Fecha del servicio"],
        ["fecha_completado", "Fecha de finalización"]
      ]);
      addField(container, "Estado", "estado", "select", [
        ["", "Todos los estados"],
        ["pendiente", "Pendiente"],
        ["en_proceso", "En proceso"],
        ["completada", "Finalizada"],
        ["cancelada", "Cancelada"]
      ]);
      addField(container, "Prioridad", "prioridad", "select", [
        ["", "Todas las prioridades"],
        ["baja", "Baja"],
        ["media", "Media"],
        ["alta", "Alta"],
        ["urgente", "Urgente"]
      ]);
      addField(container, "Tipo de servicio", "tipoServicioId", "select", [
        ["", "Todos los servicios"],
        ...serviceOptions
      ]);
      addField(container, "Reclamos", "reclamo", "select", [
        ["", "Con y sin reclamos"],
        ["con", "Solo con reclamos"],
        ["sin", "Solo sin reclamos"]
      ]);
      addField(container, "Costo mínimo", "costoMin", "number");
      addField(container, "Costo máximo", "costoMax", "number");
    } else if (type === "tecnicos") {
      addField(container, "Período según", "campoFecha", "select", [
        ["fecha_visita", "Fecha de visita completada"],
        ["fecha_completado", "Fecha de finalización de la orden"]
      ]);
      addField(container, "Técnico", "tecnicoId", "select", [
        ["", "Todos los técnicos"],
        ...technicianOptions
      ]);
      addField(container, "Estado de orden", "estado", "select", [
        ["", "Todos los estados"],
        ["pendiente", "Pendiente"],
        ["en_proceso", "En proceso"],
        ["completada", "Finalizada"],
        ["cancelada", "Cancelada"]
      ]);
      addField(container, "Tipo de servicio", "tipoServicioId", "select", [
        ["", "Todos los servicios"],
        ...serviceOptions
      ]);
    } else {
      addField(container, "Período según", "campoFecha", "select", [
        ["ordenes", "Creación de órdenes"],
        ["clientes", "Alta del cliente"]
      ]);
      const searchField = createField("Buscar cliente", "", "search");
      const searchInput = searchField.querySelector("input");
      searchInput.id = "clientSearch";
      searchInput.autocomplete = "off";
      searchField.style.gridColumn = "span 2";
      container.appendChild(searchField);
      addField(container, "Cliente que se incluirá", "clienteId", "select", [
        ["", "Todos los clientes"],
        ...clientOptions.map((client) => [String(client.id), clientLabel(client)])
      ]);
      const matchStatus = document.createElement("p");
      matchStatus.id = "clientSearchStatus";
      matchStatus.className = "report-match-status";
      container.appendChild(matchStatus);
      const selector = container.querySelector('[name="clienteId"]');
      selector.id = "clientSelector";
      searchInput.addEventListener("input", () => updateClientMatches(true));
      selector.addEventListener("change", () => updateClientMatches(false));
      updateClientMatches(false);
      addField(container, "Estado del cliente", "activo", "select", [
        ["", "Activos e inactivos"],
        ["1", "Activo"],
        ["0", "Inactivo"]
      ]);
      addField(container, "Mínimo de órdenes", "minOrdenes", "number");
    }
    document.getElementById("reportRangeHint").textContent = getRangeHint();
  } catch (error) {
    form.dataset.optionsReady = "false";
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  }
}

function getRangeHint() {
  const type = document.getElementById("reportType").value;
  const desde = document.getElementById("reportFrom").value;
  const hasta = document.getElementById("reportTo").value;
  if (type === "tecnicos" && !desde && !hasta) {
    return "Sin rango de fechas se incluye todo el historial; podés limitarlo con Desde y Hasta.";
  }
  const selector = document.querySelector('#reportSpecificFilters select[name="campoFecha"]');
  if (!selector) return "";
  const label = selector.options[selector.selectedIndex].textContent.toLowerCase();
  if (type === "clientes") {
    return `El rango se aplica a ${label}; al elegir creación de órdenes, las métricas de actividad se limitan a ese período.`;
  }
  return `El rango se aplica a ${label}.`;
}

function setDefaultReportRange() {
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  document.getElementById("reportFrom").value = localDateValue(firstDay);
  document.getElementById("reportTo").value = localDateValue(today);
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 2
  }).format(Number(value));
}

function formatDate(value) {
  if (!value) return "—";
  const [year, month, day] = String(value).slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function formatValue(key, value) {
  if (value === null || value === undefined || value === "") return "—";
  if (["costo", "total_facturado"].includes(key)) return formatCurrency(value);
  if (["fecha_creacion", "fecha_servicio", "fecha_completado", "ultimo_servicio"].includes(key)) {
    return formatDate(value);
  }
  if (key === "activo") return Number(value) === 1 ? "Activo" : "Inactivo";
  if (key === "estado") return value === "completada" ? "Finalizada" : String(value).replace("_", " ");
  if (key === "prioridad") return String(value);
  if (key === "tasa_cumplimiento") return `${Number(value || 0).toFixed(2)}%`;
  if (typeof value === "number" || (typeof value === "string" && value !== "" && !Number.isNaN(Number(value)))) {
    return Number(value).toLocaleString("es-AR", { maximumFractionDigits: 2 });
  }
  return String(value);
}

function addStatistic(container, label, value, currency) {
  const card = document.createElement("article");
  card.className = "report-stat";
  const heading = document.createElement("span");
  heading.textContent = label;
  const content = document.createElement("strong");
  content.textContent = currency ? formatCurrency(value) : formatValue("", value);
  card.append(heading, content);
  container.appendChild(card);
}

function renderStatistics(report) {
  const container = document.getElementById("reportSummary");
  container.replaceChildren();
  const metrics = report.metricas;
  if (report.tipo === "ordenes") {
    addStatistic(container, "Órdenes filtradas", metrics.cantidad_ordenes);
    addStatistic(container, "Resolución promedio (días)", metrics.promedio_resolucion_dias);
    addStatistic(container, "Ingresos totales", metrics.ingresos_totales, true);
    addStatistic(container, "Promedio por orden", metrics.promedio_por_orden, true);
    addStatistic(container, "Tasa de reclamos", `${Number(metrics.tasa_reclamos || 0).toFixed(2)}%`);
  } else if (report.tipo === "tecnicos") {
    addStatistic(container, "Órdenes asignadas", metrics.ordenes_asignadas);
    addStatistic(container, "Órdenes completadas", metrics.ordenes_completadas);
    addStatistic(container, "Visitas realizadas", metrics.visitas_realizadas);
    addStatistic(container, "Horas en campo", metrics.horas_trabajadas);
    addStatistic(container, "Reclamos recibidos", metrics.reclamos_recibidos);
  } else {
    addStatistic(container, "Clientes encontrados", metrics.cantidad_clientes);
    addStatistic(container, "Órdenes solicitadas", metrics.cantidad_ordenes);
    addStatistic(container, "Facturado en órdenes completadas", metrics.total_facturado, true);
    addStatistic(container, "Reclamos vinculados", metrics.cantidad_reclamos);
  }
}

function renderBreakdownList(elementId, rows, key) {
  const list = document.getElementById(elementId);
  list.replaceChildren();
  rows.forEach((item) => {
    const row = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = item[key] === "completada" ? "Finalizada" : String(item[key] || "Sin dato").replace("_", " ");
    const count = document.createElement("strong");
    count.textContent = Number(item.cantidad || 0).toLocaleString("es-AR");
    row.append(label, count);
    list.appendChild(row);
  });
}

function renderTable(report) {
  const columns = reportColumns[report.tipo];
  const head = document.getElementById("reportHead");
  const body = document.getElementById("reportBody");
  const headerRow = document.createElement("tr");
  columns.forEach(([, label]) => {
    const cell = document.createElement("th");
    cell.textContent = label;
    headerRow.appendChild(cell);
  });
  head.replaceChildren(headerRow);

  const rows = report.datos.map((item) => {
    const row = document.createElement("tr");
    columns.forEach(([key]) => {
      const cell = document.createElement("td");
      cell.textContent = formatValue(key, key === "nombre_completo"
        ? [item.nombre, item.apellido].filter(Boolean).join(" ")
        : item[key]);
      row.appendChild(cell);
    });
    return row;
  });
  if (rows.length) {
    body.replaceChildren(...rows);
    return;
  }
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.className = "report-message";
  cell.colSpan = columns.length;
  cell.textContent = "No hay datos para los filtros seleccionados.";
  row.appendChild(cell);
  body.replaceChildren(row);
}

function renderBreakdowns(report) {
  const container = document.getElementById("orderBreakdowns");
  container.hidden = report.tipo !== "ordenes";
  if (report.tipo !== "ordenes") return;
  renderBreakdownList("statusBreakdown", report.agrupados.estado, "estado");
  renderBreakdownList("priorityBreakdown", report.agrupados.prioridad, "prioridad");
}

function renderReport(report) {
  renderStatistics(report);
  renderBreakdowns(report);
  renderTable(report);
}

function getReportParams() {
  const params = new URLSearchParams();
  new FormData(document.getElementById("reportFilters")).forEach((value, key) => {
    if (String(value).trim() !== "") params.set(key, value);
  });
  return params;
}

function hideReportDownloads() {
  document.getElementById("reportDownloads").hidden = true;
  lastReportParams = null;
}

async function generateReport(event) {
  if (event) event.preventDefault();
  const form = document.getElementById("reportFilters");
  const errorMessage = document.getElementById("reportError");
  hideReportDownloads();
  errorMessage.hidden = true;
  if (form.dataset.optionsReady === "false") {
    errorMessage.textContent = "No se pudieron cargar las opciones necesarias para este reporte.";
    errorMessage.hidden = false;
    return;
  }
  const clientSearch = document.getElementById("clientSearch");
  const clientSelector = document.getElementById("clientSelector");
  if (clientSearch && clientSearch.value.trim() && clientSelector && !clientSelector.value) {
    const matchStatus = document.getElementById("clientSearchStatus");
    if (clientSelector.options.length > 1) {
      matchStatus.textContent = "Elegí un cliente de las coincidencias antes de generar el reporte.";
      clientSelector.focus();
    } else {
      matchStatus.textContent = "No se encontraron clientes coincidentes; probá con otro nombre o CUIT.";
      clientSearch.focus();
    }
    return;
  }

  const params = getReportParams();
  try {
    const response = await fetchWithAuth(`/api/reportes?${params.toString()}`);
    if (!response || !response.ok) {
      const result = response ? await response.json() : {};
      throw new Error(result.error || "No se pudo generar el reporte.");
    }
    const report = await response.json();
    renderReport(report);
    lastReportParams = new URLSearchParams(params);
    document.getElementById("reportDownloads").hidden = false;
  } catch (error) {
    errorMessage.textContent = error.message || "No se pudo generar el reporte.";
    errorMessage.hidden = false;
  }
}

async function downloadReport(format) {
  if (!lastReportParams) return;
  const errorMessage = document.getElementById("reportError");
  const button = document.getElementById(format === "pdf" ? "downloadPdf" : "downloadExcel");
  errorMessage.hidden = true;
  button.disabled = true;
  try {
    const response = await fetchWithAuth(
      `/api/reportes/export?${new URLSearchParams(lastReportParams).toString()}&formato=${format}`
    );
    if (!response || !response.ok) {
      const result = response ? await response.json() : {};
      throw new Error(result.error || "No se pudo descargar el reporte.");
    }

    const blob = await response.blob();
    const fallbackName = `reporte.${format === "pdf" ? "pdf" : "xlsx"}`;
    const disposition = response.headers.get("Content-Disposition") || "";
    const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
    const link = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = filenameMatch ? filenameMatch[1] : fallbackName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (error) {
    errorMessage.textContent = error.message || "No se pudo descargar el reporte.";
    errorMessage.hidden = false;
  } finally {
    button.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  setDefaultReportRange();
  document.getElementById("reportFilters").addEventListener("submit", generateReport);
  document.getElementById("reportFilters").addEventListener("input", hideReportDownloads);
  document.getElementById("reportFilters").addEventListener("change", hideReportDownloads);
  document.getElementById("reportType").addEventListener("change", async () => {
    const reportType = document.getElementById("reportType").value;
    const reportFrom = document.getElementById("reportFrom");
    const reportTo = document.getElementById("reportTo");
    if (reportType === "tecnicos") {
      reportFrom.value = "";
      reportTo.value = "";
    } else if (previousReportType === "tecnicos" && !reportFrom.value && !reportTo.value) {
      setDefaultReportRange();
    }
    previousReportType = reportType;
    await renderSpecificFilters();
    generateReport();
  });
  document.getElementById("reportSpecificFilters").addEventListener("change", (event) => {
    if (event.target.name === "campoFecha") {
      document.getElementById("reportRangeHint").textContent = getRangeHint();
    }
  });
  document.getElementById("downloadPdf").addEventListener("click", () => downloadReport("pdf"));
  document.getElementById("downloadExcel").addEventListener("click", () => downloadReport("excel"));
  document.getElementById("logoutBtn").addEventListener("click", logout);
  await renderSpecificFilters();
  generateReport();
});
