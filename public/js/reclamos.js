const tablaReclamos = document.getElementById("tablaReclamos");
let reclamosGlobal = [];
let visitasTecnicasGlobal = [];
let modoEdicion = { activo: false, id: null };

// Cargar reclamos en la tabla
async function cargarReclamos() {
  try {
    const response = await fetchWithAuth("/api/reclamos");
    if (!response || !response.ok) throw new Error("No se pudieron cargar los reclamos");
    const reclamos = await response.json();
    reclamosGlobal = reclamos;
    mostrarReclamos(reclamos);
  } catch (err) {
    console.error("Error al cargar reclamos:", err);
  }
}

// Formatear fecha
function formatearFecha(fechaIso) {
  if (!fechaIso) return "";
  const [anio, mes, dia] = String(fechaIso).slice(0, 10).split("-");
  return `${dia}/${mes}/${anio}`;
}

function descripcionVisita(reclamo) {
  if (!reclamo.visita_tecnica_id) return "Sin visita relacionada";
  const datos = [`Visita #${reclamo.visita_tecnica_id}`];
  if (reclamo.orden_servicio_id) datos.push(`Orden #${reclamo.orden_servicio_id}`);
  if (reclamo.fecha_visita) datos.push(formatearFecha(reclamo.fecha_visita));
  if (reclamo.visita_estado) datos.push(reclamo.visita_estado.replace("_", " "));
  return datos.join(" · ");
}

// Mostrar reclamos en la tabla
function mostrarReclamos(reclamos) {
  tablaReclamos.replaceChildren();

  if (reclamos.length === 0) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = 5;
    celda.textContent = "No hay reclamos registrados";
    celda.style.cssText = "text-align:center;padding:40px;color:#9ca3af";
    fila.appendChild(celda);
    tablaReclamos.appendChild(fila);
    return;
  }

  reclamos.forEach((reclamo) => {
    const fila = document.createElement("tr");
    [reclamo.id, reclamo.detalles || "-", formatearFecha(reclamo.fecha), descripcionVisita(reclamo)]
      .forEach((value) => {
        const celda = document.createElement("td");
        celda.textContent = value;
        fila.appendChild(celda);
      });
    const acciones = document.createElement("td");
    acciones.className = "acciones";
    const editar = document.createElement("button");
    editar.className = "btn-accion editar";
    editar.textContent = "Editar";
    editar.addEventListener("click", () => editarReclamo(reclamo.id));
    const eliminar = document.createElement("button");
    eliminar.className = "btn-accion eliminar";
    eliminar.textContent = "Eliminar";
    eliminar.addEventListener("click", () => eliminarReclamo(reclamo.id));
    acciones.append(editar, eliminar);
    fila.appendChild(acciones);
    tablaReclamos.appendChild(fila);
  });
}

// Filtrar reclamos por texto
function filtrarReclamos() {
  const texto = document.getElementById("buscadorReclamo").value.toLowerCase();
  const filtrados = reclamosGlobal.filter(reclamo =>
    (reclamo.detalles && reclamo.detalles.toLowerCase().includes(texto)) ||
    (reclamo.id && reclamo.id.toString().includes(texto)) ||
    (reclamo.visita_tecnica_id && reclamo.visita_tecnica_id.toString().includes(texto))
  );
  mostrarReclamos(filtrados);
}

// Abrir modal (nuevo o edición)
function abrirModal() {
  document.getElementById("modalNuevoReclamo").style.display = "flex";
  const titulo = document.getElementById("modalTitulo");
  titulo.textContent = modoEdicion.activo ? "Editar Reclamo" : "Nuevo Reclamo";
  
  // Establecer fecha actual si es nuevo
  if (!modoEdicion.activo) {
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById("inputFecha").value = hoy;
  }
}

// Mostrar modal de nuevo reclamo
async function cargarVisitasTecnicas() {
  const response = await fetchWithAuth("/api/visitas-tecnicas");
  if (!response || !response.ok) {
    throw new Error("No se pudieron cargar las visitas técnicas disponibles");
  }
  const visitas = await response.json();
  if (!Array.isArray(visitas)) {
    throw new Error("La lista de visitas técnicas no es válida");
  }
  visitasTecnicasGlobal = visitas;
}

function cargarOpcionesVisita(selectedVisitId) {
  const select = document.getElementById("inputVisitaTecnica");
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Sin visita relacionada";
  select.replaceChildren(placeholder);

  visitasTecnicasGlobal.forEach((visita) => {
    const option = document.createElement("option");
    option.value = String(visita.id_visita);
    const fecha = visita.fecha_visita ? formatearFecha(visita.fecha_visita) : "Sin fecha";
    option.textContent = `Visita #${visita.id_visita} · Orden #${visita.orden_servicio_id} · ${visita.razon_social} · ${fecha} · ${visita.estado}`;
    select.appendChild(option);
  });
  select.value = selectedVisitId ? String(selectedVisitId) : "";
}

async function nuevoReclamo() {
  try {
    await cargarVisitasTecnicas();
    modoEdicion = { activo: false, id: null };
    document.getElementById("formNuevoReclamo").reset();
    cargarOpcionesVisita(null);
    abrirModal();
  } catch (error) {
    alert(error.message);
  }
}

// Ocultar modal
function cerrarModal() {
  document.getElementById("modalNuevoReclamo").style.display = "none";
  document.getElementById("formNuevoReclamo").reset();
  modoEdicion = { activo: false, id: null };
}

// Guardar reclamo (creación o edición)
document.getElementById("formNuevoReclamo").addEventListener("submit", async function(e) {
  e.preventDefault();
  
  const detalles = document.getElementById("inputDetalles").value;
  const fecha = document.getElementById("inputFecha").value;
  const visitaValue = document.getElementById("inputVisitaTecnica").value;

  if (!detalles) {
    alert("Los detalles son obligatorios");
    return;
  }

  try {
    const url = modoEdicion.activo ? `/api/reclamos/${modoEdicion.id}` : "/api/reclamos";
    const method = modoEdicion.activo ? "PUT" : "POST";
    
    const response = await fetchWithAuth(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        detalles,
        fecha,
        visita_tecnica_id: visitaValue ? Number(visitaValue) : null
      })
    });
    
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Error al guardar reclamo");
    }
    
    cerrarModal();
    cargarReclamos();
  } catch (err) {
    console.error("Error al guardar reclamo:", err);
    alert(err.message);
  }
});

// Botón cancelar
document.getElementById("btnCancelarReclamo").addEventListener("click", cerrarModal);

// Botón cerrar (X) del modal
document.getElementById("btnCerrarModalReclamo").addEventListener("click", cerrarModal);

// Botón nuevo reclamo
document.getElementById("btnAgregarReclamo").addEventListener("click", nuevoReclamo);

// Editar reclamo
async function editarReclamo(id) {
  try {
    const response = await fetchWithAuth(`/api/reclamos/${id}`);
    if (!response || !response.ok) throw new Error("No se pudo cargar el reclamo");
    const reclamo = await response.json();
    await cargarVisitasTecnicas();

    modoEdicion = { activo: true, id };

    document.getElementById("inputDetalles").value = reclamo.detalles || "";
    cargarOpcionesVisita(reclamo.visita_tecnica_id);
    
    // Formatear fecha para input type="date"
    if (reclamo.fecha) {
      const fecha = new Date(reclamo.fecha);
      const fechaFormateada = fecha.toISOString().split('T')[0];
      document.getElementById("inputFecha").value = fechaFormateada;
    }

    abrirModal();
  } catch (err) {
    console.error("Error al cargar reclamo:", err);
    alert(err.message || "Error al cargar los datos del reclamo");
  }
}

// Eliminar reclamo
async function eliminarReclamo(id) {
  if (!confirm("¿Estás seguro de eliminar este reclamo?")) return;

  try {
    const response = await fetchWithAuth(`/api/reclamos/${id}`, {
      method: "DELETE"
    });
    if (!response) {
      throw new Error("La sesión expiró. Iniciá sesión nuevamente.");
    }
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Error al eliminar reclamo");
    }
    
    cargarReclamos();
  } catch (err) {
    console.error("Error al eliminar reclamo:", err);
    alert(err.message || "Error al eliminar el reclamo");
  }
}

// Inicializar tabla al cargar la página
document.addEventListener("DOMContentLoaded", () => {
  cargarReclamos();
  
  // Buscador
  const buscador = document.getElementById("buscadorReclamo");
  if (buscador) {
    buscador.addEventListener("input", filtrarReclamos);
  }
  
  // Logout
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logout();
    });
  }
});
