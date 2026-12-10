document.addEventListener('DOMContentLoaded', async function() {
  var calendarEl = document.getElementById('calendar');
  var eventList = document.getElementById('eventList');

  function normalizarTextoBusqueda(texto) {
    return String(texto ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase();
  }

  // Obtener órdenes del backend
  const response = await fetchWithAuth("/api/ordenes");
  const ordenes = await response.json();
  if (!Array.isArray(ordenes)) {
    console.error("La respuesta de /api/ordenes no es un array:", ordenes);
    return;
  }

  // Convierte las órdenes en eventos para FullCalendar
  const eventos = ordenes.map(o => ({
    title: `Orden #${o.id} - ${o.descripcion || o.observacion || "Sin descripción"}`,
    start: o.fecha_servicio,
    allDay: true
  }));

  // Inicializa el calendario con las órdenes
  var calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    initialDate: new Date(),
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay'
    },
    events: eventos,
    selectable: true,
  });

  calendar.render();

  function formatearFecha(fechaIso) {
    if (!fechaIso) return "";
    const fecha = new Date(fechaIso);
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const anio = fecha.getFullYear();
    return `${dia}/${mes}/${anio}`;
  }

  function renderizarListaCitas(consulta = "") {
    const termino = normalizarTextoBusqueda(consulta.trim());
    const coincidencias = ordenes
      .filter((orden) => {
        const campos = [
          orden.id,
          orden.razon_social,
          orden.descripcion,
          orden.observacion,
          orden.fecha_servicio,
          formatearFecha(orden.fecha_servicio)
        ];
        return normalizarTextoBusqueda(campos.join(" ")).includes(termino);
      })
      .sort((a, b) => {
        const fechaA = a.fecha_servicio ? new Date(a.fecha_servicio).getTime() : Number.POSITIVE_INFINITY;
        const fechaB = b.fecha_servicio ? new Date(b.fecha_servicio).getTime() : Number.POSITIVE_INFINITY;
        return fechaA - fechaB;
      });

    eventList.replaceChildren();
    if (coincidencias.length === 0) {
      const vacio = document.createElement("li");
      vacio.textContent = termino ? "No hay citas que coincidan con la búsqueda." : "No hay citas registradas.";
      eventList.appendChild(vacio);
      return;
    }

    coincidencias.forEach((orden) => {
      const li = document.createElement("li");
      const fecha = document.createElement("strong");
      fecha.textContent = formatearFecha(orden.fecha_servicio) || "Sin fecha";
      li.append(fecha, document.createTextNode(
        ` – Orden #${orden.id} (${orden.descripcion || orden.observacion || "Sin descripción"})`
      ));
      eventList.appendChild(li);
    });
  }

  const filtroCitas = document.getElementById("buscarCitaAgenda");
  filtroCitas.addEventListener("input", () => renderizarListaCitas(filtroCitas.value));
  renderizarListaCitas();
  //logout
    const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      window.location.href = "/login";
    });
  }
});
