const tablaOrdenes = document.getElementById("tablaOrdenes");
let ordenesGlobal = [];
let modoEdicion = { activo: false, id: null };

function normalizarTextoBusqueda(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

// Cargar órdenes en la tabla
async function cargarOrdenes() {
  try {
    const response = await fetchWithAuth("/api/ordenes");
    const ordenes = await response.json();
    ordenesGlobal = ordenes;
    mostrarOrdenes(ordenes);
  } catch (err) {
    console.error("Error al cargar órdenes:", err);
  }
}

// Formatear fecha
function formatearFecha(fechaIso) {
  if (!fechaIso) return "";
  const fecha = new Date(fechaIso);
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const anio = fecha.getFullYear();
  const hora = String(fecha.getHours()).padStart(2, '0');
  const min = String(fecha.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${anio} ${hora}:${min}`;
}

// Mostrar órdenes en la tabla
function mostrarOrdenes(ordenes) {
  tablaOrdenes.innerHTML = "";
  ordenes.forEach(orden => {
    const fila = document.createElement("tr");
    fila.innerHTML = `
      <td>${orden.id}</td>
      <td>${orden.razon_social}</td>
      <td>${orden.descripcion || orden.observacion || ''}</td>
      <td>${orden.estado}</td>
      <td>${orden.prioridad}</td>
      <td>${formatearFecha(orden.fecha_creacion)}</td>
      <td>${formatearFecha(orden.fecha_servicio)}</td>
      <td class="visitas-accion">
        <button class="btn-accion visitas" onclick="gestionarVisitas(${orden.id})">Visitas</button>
      </td>
      <td class="acciones">
        <div class="acciones-botones">
          <button class="btn-accion editar" onclick="editarOrden(${orden.id})">Editar</button>
          <button class="btn-accion eliminar" onclick="eliminarOrden(${orden.id})">Eliminar</button>
          <button class="btn-accion ver" onclick="verOrden(${orden.id})">Ver</button>
        </div>
      </td>
    `;
    tablaOrdenes.appendChild(fila);
  });
}

function filtrarOrdenes() {
  const texto = document.getElementById("buscarOrden").value.toLowerCase();
  const filtradas = ordenesGlobal.filter(orden =>
    (orden.descripcion && orden.descripcion.toLowerCase().includes(texto)) ||
    (orden.observacion && orden.observacion.toLowerCase().includes(texto)) ||
    (orden.razon_social && orden.razon_social.toLowerCase().includes(texto)) ||
    (orden.estado && orden.estado.toLowerCase().includes(texto)) ||
    (orden.prioridad && orden.prioridad.toLowerCase().includes(texto))
  );
  mostrarOrdenes(filtradas);
}

function prepararSelect(select, placeholderText) {
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = placeholderText;
  placeholder.disabled = true;
  placeholder.selected = true;
  select.replaceChildren(placeholder);
}

function filtrarOpcionesSelect(inputId, selectId, statusId) {
  const input = document.getElementById(inputId);
  const select = document.getElementById(selectId);
  const status = document.getElementById(statusId);
  const query = normalizarTextoBusqueda(input.value.trim());
  let matches = 0;

  Array.from(select.options).forEach((option) => {
    if (option.value === "") return;
    option.hidden = !normalizarTextoBusqueda(option.textContent).includes(query);
    if (!option.hidden) matches += 1;
  });

  if (select.selectedOptions[0]?.hidden) select.value = "";
  status.hidden = query.length === 0 || matches > 0;
  status.textContent = status.hidden ? "" : `No hay coincidencias para “${input.value.trim()}”.`;
}

function reiniciarBusquedaCatalogos() {
  ["buscarClienteOrden", "buscarTipoServicio", "buscarTecnicoOrden"].forEach((id) => {
    const input = document.getElementById(id);
    input.value = "";
    input.disabled = false;
  });
  ["sinResultadosCliente", "sinResultadosTipoServicio", "sinResultadosTecnico"].forEach((id) => {
    const status = document.getElementById(id);
    status.textContent = "";
    status.hidden = true;
  });
}

// Abrir modal (nuevo o edición) y cargar clientes
async function abrirModal() {
  document.getElementById("modalNuevaOrden").style.display = "flex";
  const titulo = document.getElementById("modalTitulo");
  titulo.textContent = modoEdicion.activo ? "Editar Orden" : "Nueva Orden";
  reiniciarBusquedaCatalogos();

  // Cargar clientes
  const selectCliente = document.getElementById("selectCliente");
  prepararSelect(selectCliente, "Seleccione un cliente");
  const clientesResp = await fetchWithAuth("/api/clientes");
  const clientes = await clientesResp.json();
  
  if (clientes.length === 0) {
    prepararSelect(selectCliente, "No hay clientes disponibles");
    document.getElementById("buscarClienteOrden").disabled = true;
    console.warn("⚠️ No hay clientes en la base de datos");
  } else {
    clientes.forEach(c => {
      const option = document.createElement("option");
      const clienteId = c.id_cliente || c.id;
      if (!clienteId) {
        console.error("❌ Cliente sin ID:", c);
        return;
      }
      option.value = clienteId;
      option.textContent = c.razon_social;
      selectCliente.appendChild(option);
    });
  }
  
  // Cargar tipos de servicio
  const selectTipoServicio = document.getElementById("selectTipoServicio");
  prepararSelect(selectTipoServicio, "Seleccione un tipo de servicio");
  
  try {
    const tiposResp = await fetchWithAuth("/api/tipo-servicio");
    
    if (!tiposResp.ok) {
      console.error("❌ Error al cargar tipos de servicio:", tiposResp.status);
      prepararSelect(selectTipoServicio, "Error al cargar tipos de servicio");
      document.getElementById("buscarTipoServicio").disabled = true;
    } else {
      const tipos = await tiposResp.json();
      
      if (tipos.length === 0) {
        prepararSelect(selectTipoServicio, "No hay tipos de servicio disponibles");
        document.getElementById("buscarTipoServicio").disabled = true;
      } else {
        tipos.forEach(t => {
          const option = document.createElement("option");
          option.value = t.id;
          const texto = t.detalle || t.nombre;
          option.textContent = texto;
          selectTipoServicio.appendChild(option);
        });
      }
    }
  } catch (error) {
    console.error("❌ Error al cargar tipos de servicio:", error);
    prepararSelect(selectTipoServicio, "Error al cargar tipos de servicio");
    document.getElementById("buscarTipoServicio").disabled = true;
  }
  
  // Cargar técnicos
  const selectTecnico = document.getElementById("selectTecnico");
  prepararSelect(selectTecnico, "Seleccione un técnico");
  
  try {
    const tecnicosResp = await fetchWithAuth("/api/tecnicos");
    
    if (!tecnicosResp.ok) {
      console.error("❌ Error al cargar técnicos:", tecnicosResp.status);
      prepararSelect(selectTecnico, "Error al cargar técnicos");
      document.getElementById("buscarTecnicoOrden").disabled = true;
    } else {
      const tecnicos = await tecnicosResp.json();
      
      if (tecnicos.length === 0) {
        prepararSelect(selectTecnico, "No hay técnicos disponibles");
        document.getElementById("buscarTecnicoOrden").disabled = true;
      } else {
        tecnicos.forEach(t => {
          const option = document.createElement("option");
          const tecnicoId = t.id_tecnico || t.id;
          option.value = tecnicoId;
          option.textContent = `${t.nombre} ${t.apellido}`;
          selectTecnico.appendChild(option);
        });
      }
    }
  } catch (error) {
    console.error("❌ Error al cargar técnicos:", error);
    prepararSelect(selectTecnico, "Error al cargar técnicos");
    document.getElementById("buscarTecnicoOrden").disabled = true;
  }
}

// Mostrar modal de nueva orden (reset y abrir)
async function nuevaOrden() {
  modoEdicion = { activo: false, id: null };
  document.getElementById("formNuevaOrden").reset();
  await abrirModal();
}

// Ocultar modal
function cerrarModal() {
  document.getElementById("modalNuevaOrden").style.display = "none";
  document.getElementById("formNuevaOrden").reset();
  modoEdicion = { activo: false, id: null };
}

// Guardar orden (creación o edición)
document.getElementById("formNuevaOrden").addEventListener("submit", async function(e) {
  e.preventDefault();
  const cliente_id = document.getElementById("selectCliente").value;
  const tipo_servicio_id = document.getElementById("selectTipoServicio").value;
  const tecnico_id = document.getElementById("selectTecnico").value;
  const observacion = document.getElementById("inputObservacion").value;
  const estado = document.getElementById("selectEstado").value;
  const prioridad = document.getElementById("selectPrioridad").value;
  const costo = document.getElementById("inputCosto").value;
  const fecha_creacion = document.getElementById("inputFechaCreacion").value;
  const fecha_servicio = document.getElementById("inputFechaServicio").value || null;

  // Validación del cliente
  if (!cliente_id || cliente_id === '' || cliente_id === 'undefined') {
    alert("Por favor selecciona un cliente válido");
    console.error("❌ ID de cliente inválido:", cliente_id);
    return;
  }

  try {
    const url = modoEdicion.activo ? `/api/ordenes/${modoEdicion.id}` : "/api/ordenes";
    const method = modoEdicion.activo ? "PUT" : "POST";
    const response = await fetchWithAuth(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cliente_id,
        tipo_servicio_id,
        tecnico_id,
        observacion,
        estado,
        prioridad,
        costo,
        fecha_creacion,
        fecha_servicio
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || "Error al guardar orden");
    }
    
    cerrarModal();
    cargarOrdenes();
  } catch (err) {
    console.error("Error al crear orden:", err);
  }
});

// Botón cancelar
document.getElementById("btnCancelarModal").addEventListener("click", cerrarModal);

// Botón cerrar (X) del modal
document.getElementById("btnCerrarModalOrden").addEventListener("click", cerrarModal);

async function editarOrden(id) {
  try {
    const response = await fetchWithAuth(`/api/ordenes/${id}`);
    const orden = await response.json();

    modoEdicion = { activo: true, id };

    await abrirModal();

    document.getElementById("selectCliente").value = orden.cliente_id;
    document.getElementById("inputObservacion").value = orden.observacion || "";
    // Convertir estado de vuelta a formato de select (capitalizado)
    const estadoCapitalizado = orden.estado ? orden.estado.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : "Pendiente";
    const prioridadCapitalizada = orden.prioridad ? orden.prioridad.charAt(0).toUpperCase() + orden.prioridad.slice(1) : "Media";
    document.getElementById("selectEstado").value = estadoCapitalizado;
    document.getElementById("selectPrioridad").value = prioridadCapitalizada;
    // input type=date espera formato YYYY-MM-DD
    const toDateInput = (iso) => iso ? new Date(iso).toISOString().slice(0,10) : "";
    document.getElementById("inputFechaCreacion").value = toDateInput(orden.fecha_creacion);
    document.getElementById("inputFechaServicio").value = toDateInput(orden.fecha_servicio);
  } catch (err) {
    console.error("Error al editar orden:", err);
  }
}

async function eliminarOrden(id) {
  const confirmar = confirm(`¿Seguro que deseas eliminar la orden #${id}?`);
  if (!confirmar) return;
  try {
    await fetchWithAuth(`/api/ordenes/${id}`, { method: "DELETE" });
    cargarOrdenes();
  } catch (err) {
    console.error("Error al eliminar orden:", err);
  }
}

async function verOrden(id) {
  try {
    const response = await fetchWithAuth(`/api/ordenes/${id}`);
    const orden = await response.json();
    const cont = document.getElementById("contenidoVerOrden");
    cont.innerHTML = `
      <ul style="list-style:none; padding-left:0;">
        <li><strong>Orden #:</strong> ${orden.id}</li>
        <li><strong>Cliente:</strong> ${orden.razon_social}</li>
        <li><strong>Descripción:</strong> ${orden.descripcion || orden.observacion || "-"}</li>
        <li><strong>Estado:</strong> ${orden.estado || "-"}</li>
        <li><strong>Prioridad:</strong> ${orden.prioridad || "-"}</li>
        <li><strong>Fecha creación:</strong> ${formatearFecha(orden.fecha_creacion)}</li>
        <li><strong>Fecha servicio:</strong> ${formatearFecha(orden.fecha_servicio)}</li>
      </ul>
    `;
    document.getElementById("modalVerOrden").style.display = "flex";
  } catch (err) {
    console.error("Error al ver orden:", err);
  }
}

let ordenVisitaActual = null;
let visitaEditandoId = null;
let visitasOrdenActuales = [];

function valorFechaVisita(fecha) {
  if (!fecha) return "";
  if (fecha instanceof Date) {
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
  }
  return String(fecha).slice(0, 10);
}

function formatearFechaVisita(fecha) {
  const fechaTexto = valorFechaVisita(fecha);
  if (!fechaTexto) return "Sin fecha";
  const partes = fechaTexto.split("-");
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fechaTexto;
}

function campoDetalleVisita(label, value) {
  const campo = document.createElement("p");
  const nombre = document.createElement("strong");
  nombre.textContent = `${label}: `;
  campo.append(nombre, document.createTextNode(value || "Sin dato"));
  return campo;
}

function mostrarListaVisitas(visitas, noCoincidencias = false) {
  const lista = document.getElementById("listaVisitas");
  lista.replaceChildren();

  if (visitas.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "visitas-vacio";
    vacio.textContent = noCoincidencias
      ? "No hay visitas que coincidan con la búsqueda."
      : "Esta orden todavía no tiene visitas técnicas.";
    lista.appendChild(vacio);
    return;
  }

  visitas.forEach((visita) => {
    const item = document.createElement("article");
    item.className = "visita-item";

    const encabezado = document.createElement("div");
    encabezado.className = "visita-item-header";
    const titulo = document.createElement("h3");
    titulo.textContent = `Visita #${visita.id_visita} · ${formatearFechaVisita(visita.fecha_visita)}`;
    const estado = document.createElement("span");
    estado.className = `visita-estado estado-${visita.estado}`;
    estado.textContent = visita.estado.replaceAll("_", " ");
    encabezado.append(titulo, estado);

    const detalles = document.createElement("div");
    detalles.className = "visita-item-detalles";
    detalles.append(
      campoDetalleVisita("Horario", [visita.hora_inicio, visita.hora_cierre].filter(Boolean).join(" - ")),
      campoDetalleVisita("Dirección", visita.direccion),
      campoDetalleVisita("Descripción", visita.descripcion),
      campoDetalleVisita("Observaciones", visita.observaciones)
    );

    const acciones = document.createElement("div");
    acciones.className = "visita-item-acciones";
    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "btn-secondary";
    editar.textContent = "Editar";
    editar.addEventListener("click", () => abrirFormularioVisita(visita));
    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "btn-danger";
    eliminar.textContent = "Eliminar";
    eliminar.addEventListener("click", () => eliminarVisita(visita.id_visita));
    acciones.append(editar, eliminar);

    item.append(encabezado, detalles, acciones);
    lista.appendChild(item);
  });
}

async function gestionarVisitas(ordenId) {
  ordenVisitaActual = ordenId;
  visitaEditandoId = null;
  visitasOrdenActuales = [];
  document.getElementById("buscarVisita").value = "";
  document.querySelector(".visitas-searchbar").hidden = true;
  document.getElementById("tituloVisitas").textContent = `Visitas técnicas · Orden #${ordenId}`;
  document.getElementById("formVisita").hidden = true;
  document.getElementById("listaVisitas").hidden = false;
  document.querySelector(".visitas-toolbar").hidden = false;
  document.getElementById("estadoVisitas").textContent = "";
  document.getElementById("modalVisitas").style.display = "flex";
  await cargarVisitas();
}

async function cargarVisitas() {
  const estado = document.getElementById("estadoVisitas");
  const lista = document.getElementById("listaVisitas");
  estado.textContent = "Cargando visitas...";
  lista.replaceChildren();
  try {
    const response = await fetchWithAuth(`/api/ordenes/${ordenVisitaActual}/visitas`);
    if (!response) return;
    const visitas = await response.json();
    if (!response.ok) throw new Error(visitas.error || "No se pudieron cargar las visitas");
    visitasOrdenActuales = visitas;
    document.querySelector(".visitas-searchbar").hidden = visitas.length === 0;
    filtrarVisitas();
  } catch (error) {
    estado.textContent = error.message;
    console.error("Error al cargar visitas técnicas:", error);
  }
}

function filtrarVisitas() {
  const texto = document.getElementById("buscarVisita").value.trim();
  const query = normalizarTextoBusqueda(texto);
  const coincidencias = visitasOrdenActuales.filter((visita) => {
    const campos = [
      visita.id_visita,
      valorFechaVisita(visita.fecha_visita),
      formatearFechaVisita(visita.fecha_visita),
      visita.hora_inicio,
      visita.hora_cierre,
      visita.direccion,
      visita.descripcion,
      visita.estado,
      visita.observaciones
    ];
    return normalizarTextoBusqueda(campos.join(" ")).includes(query);
  });

  const total = visitasOrdenActuales.length;
  const visibles = coincidencias.length;
  document.getElementById("estadoVisitas").textContent = query
    ? `${visibles} de ${total} visitas`
    : `${total} visita${total === 1 ? "" : "s"}`;
  mostrarListaVisitas(coincidencias, texto.length > 0);
}

function abrirFormularioVisita(visita = null) {
  const form = document.getElementById("formVisita");
  form.reset();
  visitaEditandoId = visita ? visita.id_visita : null;
  document.getElementById("tituloFormularioVisita").textContent = visita ? `Editar visita #${visita.id_visita}` : "Nueva visita";
  const hoy = new Date();
  const fechaActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  document.getElementById("fechaVisita").value = visita ? valorFechaVisita(visita.fecha_visita) : fechaActual;
  document.getElementById("horaInicioVisita").value = visita?.hora_inicio || "";
  document.getElementById("horaCierreVisita").value = visita?.hora_cierre || "";
  document.getElementById("direccionVisita").value = visita?.direccion || "";
  document.getElementById("descripcionVisita").value = visita?.descripcion || "";
  document.getElementById("estadoVisita").value = visita?.estado || "programada";
  document.getElementById("observacionesVisita").value = visita?.observaciones || "";
  document.getElementById("estadoVisitas").textContent = "";
  document.getElementById("listaVisitas").hidden = true;
  document.querySelector(".visitas-toolbar").hidden = true;
  document.querySelector(".visitas-searchbar").hidden = true;
  form.hidden = false;
}

function cancelarFormularioVisita() {
  document.getElementById("formVisita").reset();
  document.getElementById("formVisita").hidden = true;
  document.getElementById("listaVisitas").hidden = false;
  document.querySelector(".visitas-toolbar").hidden = false;
  document.querySelector(".visitas-searchbar").hidden = visitasOrdenActuales.length === 0;
  visitaEditandoId = null;
  document.getElementById("estadoVisitas").textContent = "";
}

async function eliminarVisita(visitaId) {
  if (!confirm(`¿Eliminar la visita #${visitaId}?`)) return;
  try {
    const response = await fetchWithAuth(`/api/ordenes/${ordenVisitaActual}/visitas/${visitaId}`, { method: "DELETE" });
    if (!response) return;
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "No se pudo eliminar la visita");
    await cargarVisitas();
  } catch (error) {
    document.getElementById("estadoVisitas").textContent = error.message;
  }
}

// Inicializar tabla al cargar la página
document.addEventListener("DOMContentLoaded", () => {
  cargarOrdenes();
  document.getElementById("buscarClienteOrden").addEventListener("input", () => {
    filtrarOpcionesSelect("buscarClienteOrden", "selectCliente", "sinResultadosCliente");
  });
  document.getElementById("buscarTipoServicio").addEventListener("input", () => {
    filtrarOpcionesSelect("buscarTipoServicio", "selectTipoServicio", "sinResultadosTipoServicio");
  });
  document.getElementById("buscarTecnicoOrden").addEventListener("input", () => {
    filtrarOpcionesSelect("buscarTecnicoOrden", "selectTecnico", "sinResultadosTecnico");
  });
  const buscador = document.getElementById("buscarOrden");
  if (buscador) {
    buscador.addEventListener("input", filtrarOrdenes);
  }
  const btnNuevaOrden = document.getElementById("btnNuevaOrden");
  if (btnNuevaOrden) {
    btnNuevaOrden.addEventListener("click", nuevaOrden);
  }
  const btnCerrarVerOrden = document.getElementById("btnCerrarVerOrden");
  if (btnCerrarVerOrden) {
    btnCerrarVerOrden.addEventListener("click", () => {
      document.getElementById("modalVerOrden").style.display = "none";
      document.getElementById("contenidoVerOrden").innerHTML = "";
    });
  }

  document.getElementById("btnNuevaVisita").addEventListener("click", () => abrirFormularioVisita());
  document.getElementById("buscarVisita").addEventListener("input", filtrarVisitas);
  document.getElementById("btnCancelarVisita").addEventListener("click", cancelarFormularioVisita);
  document.getElementById("btnCerrarVisitas").addEventListener("click", () => {
    document.getElementById("modalVisitas").style.display = "none";
    cancelarFormularioVisita();
    ordenVisitaActual = null;
  });
  document.getElementById("formVisita").addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = {
      fecha_visita: document.getElementById("fechaVisita").value,
      hora_inicio: document.getElementById("horaInicioVisita").value || null,
      hora_cierre: document.getElementById("horaCierreVisita").value || null,
      direccion: document.getElementById("direccionVisita").value,
      descripcion: document.getElementById("descripcionVisita").value,
      estado: document.getElementById("estadoVisita").value,
      observaciones: document.getElementById("observacionesVisita").value
    };
    const editando = visitaEditandoId !== null;
    const url = `/api/ordenes/${ordenVisitaActual}/visitas${editando ? `/${visitaEditandoId}` : ""}`;
    const boton = document.getElementById("btnGuardarVisita");
    boton.disabled = true;
    try {
      const response = await fetchWithAuth(url, {
        method: editando ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      if (!response) return;
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo guardar la visita");
      cancelarFormularioVisita();
      await cargarVisitas();
    } catch (error) {
      document.getElementById("estadoVisitas").textContent = error.message;
    } finally {
      boton.disabled = false;
    }
  });
});

//logout
if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logout();
    })};