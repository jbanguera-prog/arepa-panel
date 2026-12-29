let db = loadDB();
let sesionActual = null;
let periodoActivo = "semanal";
let tendenciaActiva = "semanal";
let fiadoFiltroActivo = "pendiente";

const formatoCOP = (n) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(n);

const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const mesActualISO = () => hoyISO().slice(0, 7);

function obtenerPrecioArepaUnit() {
  const arepa =
    db.productos.find((p) => p.codigo === "PRO-001") ||
    db.productos.find((p) => p.nombre.toLowerCase().includes("arepa") && !p.nombre.toLowerCase().includes("paquete"));
  return arepa ? Number(arepa.precioVenta) || 5000 : 5000;
}

function obtenerProductosArepa() {
  const arepas = db.productos.filter(
    (p) => p.nombre.toLowerCase().includes("arepa") && !p.nombre.toLowerCase().includes("paquete")
  );
  return arepas.length > 0 ? arepas : db.productos;
}

function descontarPorMontoBold(monto, fecha, franja, vendedor, referencia) {
  const valor = Number(monto) || 0;
  const precioUnit = obtenerPrecioArepaUnit();
  const unidades = Math.floor(valor / precioUnit);
  const candidatas = obtenerProductosArepa();

  const descontadoPor = {};
  for (let i = 0; i < unidades; i++) {
    const ordenada = [...candidatas].sort((a, b) => (b.stock || 0) - (a.stock || 0));
    const elegida = ordenada[0];
    if (!elegida) break;

    elegida.stock = Math.max(0, Number(((elegida.stock || 0) - 1).toFixed(2)));
    (elegida.receta || []).forEach((r) => {
      const ins = db.insumos.find((item) => item.codigo === r.codigo);
      if (ins) ins.stock = Math.max(0, Number((ins.stock - r.cantidad).toFixed(2)));
    });
    descontadoPor[elegida.nombre] = (descontadoPor[elegida.nombre] || 0) + 1;
  }

  const resumenProductos = Object.entries(descontadoPor)
    .map(([nom, cant]) => `${cant}× ${nom}`)
    .join(", ");

  db.ventas.unshift({
    id: referencia || Date.now(),
    fecha: fecha || hoyISO(),
    franja: franja || "Bold auto",
    producto: resumenProductos ? `Bold auto (${resumenProductos})` : "Pago Bold",
    cantidad: unidades,
    total: valor,
    medioPago: "Bold (Link / QR)",
    vendedor: vendedor || "BOLD WEBHOOK"
  });

  return { unidades, resumenProductos, precioUnit };
}

function colorTrabajador(nombre) {
  if (!nombre) return { bg: "#ffffff", text: "#78716c", border: "#e7e5e4" };
  const idx = db.trabajadores.filter(Boolean).indexOf(nombre);
  return PALETA_CALIDA[(idx >= 0 ? idx : 0) % PALETA_CALIDA.length];
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2500);
}

// LOGO PERSONALIZADO
function renderLogo() {
  const logo = db.logo || "";
  const aplicar = (el, esGrande) => {
    if (!el) return;
    if (logo.startsWith("data:image/")) {
      el.innerHTML = `<img src="${logo}" alt="AREPA" class="brand-logo-img ${esGrande ? "lg" : ""}">`;
    } else {
      el.textContent = "🫓";
    }
  };
  aplicar(document.getElementById("login-logo"), true);
  aplicar(document.getElementById("sidebar-logo"), false);
  aplicar(document.getElementById("config-logo-preview"), true);
}

renderLogo();

document.getElementById("logo-file-input").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast("Selecciona un archivo de imagen válido");
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const size = 200;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const lado = Math.min(img.width, img.height);
      const sx = (img.width - lado) / 2;
      const sy = (img.height - lado) / 2;
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, size, size);
      db.logo = canvas.toDataURL("image/png");
      saveDB(db);
      renderLogo();
      toast("Logo actualizado");
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById("btn-reset-logo").addEventListener("click", () => {
  db.logo = "";
  saveDB(db);
  document.getElementById("logo-file-input").value = "";
  renderLogo();
  toast("Logo restaurado");
});

function etiquetaRol(u) {
  if (!u) return "";
  const fem = u.genero === "femenino";
  if (u.role === "admin") return fem ? "Propietaria / Admin" : "Propietario / Admin";
  return fem ? "Vendedora" : "Vendedor";
}

// LOGIN & PERMISOS
document.getElementById("form-login").addEventListener("submit", (e) => {
  e.preventDefault();
  const u = document.getElementById("login-user").value.trim().toLowerCase();
  const p = document.getElementById("login-pass").value;
  const encontrado = db.usuarios.find((x) => x.user.toLowerCase() === u && x.pass === p);

  if (!encontrado) {
    document.getElementById("login-error").textContent = "Usuario o contraseña incorrectos.";
    return;
  }

  sesionActual = encontrado;
  encontrado.ultimoAcceso = new Date().toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  encontrado.enLinea = true;
  saveDB(db);
  document.getElementById("login-error").textContent = "";
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");

  document.getElementById("active-user-name").textContent = encontrado.user;
  document.getElementById("active-user-role").textContent = etiquetaRol(encontrado);
  renderAvatarElemento(document.getElementById("active-user-avatar"), encontrado);

  document.querySelectorAll(".admin-only").forEach((el) => {
    el.classList.toggle("hidden", encontrado.role !== "admin");
  });

  inicializar();
  irAPestana("dashboard");
  renderTodo();
});

document.getElementById("btn-logout").addEventListener("click", () => {
  if (sesionActual) {
    const enDb = db.usuarios.find((u) => u.user === sesionActual.user);
    if (enDb) {
      enDb.enLinea = false;
      saveDB(db);
    }
  }
  sesionActual = null;
  irAPestana("dashboard");
  document.getElementById("app").classList.add("hidden");
  document.getElementById("login-screen").classList.remove("hidden");
  document.getElementById("form-login").reset();
});

// NAVEGACIÓN
const TITULOS = {
  dashboard: "Resumen General",
  ventas: "Registrar Venta",
  fiados: "Control de Fiados",
  horarios: "Horarios y Nómina Semanal",
  inventario: "Inventario e Insumos",
  reportes: "Reportes de Ventas",
  ranking: "Top Vendedores del Mes",
  config: "Usuarios y Link Bold"
};

function irAPestana(tabId) {
  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabId);
  });
  document.querySelectorAll(".tab").forEach((t) => {
    t.classList.toggle("active", t.id === `tab-${tabId}`);
  });
  const titleEl = document.getElementById("page-title");
  if (titleEl) titleEl.textContent = TITULOS[tabId] || "AREPA";
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    irAPestana(btn.dataset.tab);
    renderTodo();
  });
});

// TENDENCIA TOGGLE
document.querySelectorAll(".trend-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".trend-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    tendenciaActiva = btn.dataset.trend;
    renderTendencia();
  });
});

// INICIALIZAR
function inicializar() {
  const hoy = hoyISO();
  document.getElementById("venta-fecha").value = hoy;
  document.getElementById("bold-rapido-fecha").value = hoy;
  document.getElementById("cierre-fecha").value = hoy;
  document.getElementById("fiado-fecha").value = hoy;
  if (sesionActual) {
    const inpFiadoVend = document.getElementById("fiado-vendedor");
    if (inpFiadoVend) {
      inpFiadoVend.value = (sesionActual.user || "").toUpperCase();
      inpFiadoVend.readOnly = sesionActual.role !== "admin";
    }
  }
  document.getElementById("ranking-mes").value = mesActualISO();
  document.getElementById("valor-hora-input").value = db.valorHora;
  document.getElementById("bold-url-input").value = db.boldLink || "";
  actualizarBotonBold();
  llenarSelects();
  actualizarPreviewBoldRapido();
  actualizarPreviewCierre();
}

function actualizarBotonBold() {
  const link = document.getElementById("topbar-bold-link");
  if (db.boldLink) {
    link.href = db.boldLink;
    link.classList.remove("hidden");
  } else {
    link.classList.add("hidden");
  }
}

function llenarSelects() {
  const selProd = document.getElementById("venta-producto");
  selProd.innerHTML = db.productos
    .map((p) => `<option value="${p.codigo}">${p.nombre} (${formatoCOP(p.precioVenta)})</option>`)
    .join("");

  const selFiadoProd = document.getElementById("fiado-producto");
  if (selFiadoProd) {
    selFiadoProd.innerHTML = db.productos
      .map((p) => `<option value="${p.codigo}">${p.nombre} (${formatoCOP(p.precioVenta)})</option>`)
      .join("");
  }

  const selTurnoCierre = document.getElementById("cierre-turno");
  if (selTurnoCierre) {
    const horas = (db.horario || []).map((f) => f.hora).filter(Boolean);
    selTurnoCierre.innerHTML = [
      ...horas.map((h) => `<option value="${h}">${h}</option>`),
      `<option value="Día completo">Día completo</option>`
    ].join("");
  }

  const selEnt = document.getElementById("entrada-codigo");
  selEnt.innerHTML = [
    ...db.productos.map((p) => `<option value="${p.codigo}">[Producto] ${p.nombre}</option>`),
    ...db.insumos.map((i) => `<option value="${i.codigo}">[Insumo] ${i.nombre}</option>`)
  ].join("");

  const datalist = document.getElementById("lista-vendedores-sugeridos");
  datalist.innerHTML = db.trabajadores.filter(Boolean).map((t) => `<option value="${t}">`).join("");

  if (db.productos[0]) {
    document.getElementById("topbar-precio").textContent = formatoCOP(obtenerPrecioArepaUnit());
  }
  actualizarPrecioDesdeProducto();
  actualizarPrecioFiadoDesdeProducto();
  actualizarPreviewBoldRapido();
  renderCierreInputs();
}

function actualizarPreviewBoldRapido() {
  const input = document.getElementById("bold-rapido-monto");
  const prev = document.getElementById("bold-rapido-preview");
  const info = document.getElementById("bold-rapido-precio-info");
  if (!input || !prev) return;
  const monto = Number(input.value) || 0;
  const precio = obtenerPrecioArepaUnit();
  const und = Math.floor(monto / precio);
  prev.textContent = `${und} arepa${und === 1 ? "" : "s"}`;
  if (info) info.textContent = ` (a ${formatoCOP(precio)} c/u — se descuenta de la que más stock tenga)`;
}

function renderCierreInputs() {
  const cont = document.getElementById("cierre-arepas-inputs");
  if (!cont) return;
  cont.innerHTML = db.productos.map((p) => `
    <div class="field" style="margin-bottom:0;">
      <label for="cierre-stk-${p.codigo}">${p.nombre} <span class="muted">(actual: ${p.stock})</span></label>
      <input type="number" id="cierre-stk-${p.codigo}" min="0" step="1" placeholder="Ej: ${p.stock}" data-codigo="${p.codigo}">
    </div>`).join("");
}

function actualizarPreviewCierre() {
  const mon = Number(document.getElementById("cierre-monedas")?.value) || 0;
  const efe = Number(document.getElementById("cierre-efectivo")?.value) || 0;
  const prev = document.getElementById("cierre-total-preview");
  if (prev) prev.textContent = formatoCOP(mon + efe);
}

function actualizarPrecioDesdeProducto() {
  const cod = document.getElementById("venta-producto").value;
  const prod = db.productos.find((p) => p.codigo === cod);
  const inpPrecio = document.getElementById("venta-precio");
  if (inpPrecio && prod) inpPrecio.value = prod.precioVenta;
  actualizarPreviewVenta();
}

function actualizarPreviewVenta() {
  const cant = Number(document.getElementById("venta-cantidad").value) || 0;
  const precio = Number(document.getElementById("venta-precio")?.value) || 0;
  document.getElementById("venta-total-preview").textContent = formatoCOP(precio * cant);
}

document.getElementById("venta-producto").addEventListener("change", actualizarPrecioDesdeProducto);
document.getElementById("venta-cantidad").addEventListener("input", actualizarPreviewVenta);
document.getElementById("venta-cantidad").addEventListener("change", actualizarPreviewVenta);
document.getElementById("venta-precio").addEventListener("input", actualizarPreviewVenta);
document.getElementById("venta-precio").addEventListener("change", actualizarPreviewVenta);

// FIADOS (PRECIOS, GUARDAR, FILTROS, MARCAR PAGADA)
function actualizarPrecioFiadoDesdeProducto() {
  const cod = document.getElementById("fiado-producto")?.value;
  const prod = db.productos.find((p) => p.codigo === cod);
  const inpPrecio = document.getElementById("fiado-precio");
  if (inpPrecio && prod) inpPrecio.value = prod.precioVenta;
  actualizarPreviewFiado();
}

function actualizarPreviewFiado() {
  const cant = Number(document.getElementById("fiado-cantidad")?.value) || 0;
  const precio = Number(document.getElementById("fiado-precio")?.value) || 0;
  const prev = document.getElementById("fiado-total-preview");
  if (prev) prev.textContent = formatoCOP(precio * cant);
}

document.getElementById("fiado-producto").addEventListener("change", actualizarPrecioFiadoDesdeProducto);
document.getElementById("fiado-cantidad").addEventListener("input", actualizarPreviewFiado);
document.getElementById("fiado-cantidad").addEventListener("change", actualizarPreviewFiado);
document.getElementById("fiado-precio").addEventListener("input", actualizarPreviewFiado);
document.getElementById("fiado-precio").addEventListener("change", actualizarPreviewFiado);

document.getElementById("form-fiado").addEventListener("submit", (e) => {
  e.preventDefault();
  const fecha = document.getElementById("fiado-fecha").value;
  const cliente = document.getElementById("fiado-cliente").value.trim();
  const cod = document.getElementById("fiado-producto").value;
  const cantidad = Number(document.getElementById("fiado-cantidad").value) || 0;
  const precioUnit = Number(document.getElementById("fiado-precio").value) || 0;
  const vendedor = document.getElementById("fiado-vendedor").value.trim().toUpperCase();
  const nota = document.getElementById("fiado-nota").value.trim();

  const prod = db.productos.find((p) => p.codigo === cod);
  if (!prod || !cliente || cantidad <= 0) return;

  // Descontar stock porque la arepa ya salió de la chaza
  prod.stock = Math.max(0, Number((prod.stock - cantidad).toFixed(2)));
  (prod.receta || []).forEach((r) => {
    const ins = db.insumos.find((i) => i.codigo === r.codigo);
    if (ins) ins.stock = Math.max(0, Number((ins.stock - r.cantidad * cantidad).toFixed(2)));
  });

  if (!Array.isArray(db.fiados)) db.fiados = [];
  db.fiados.unshift({
    id: Date.now(),
    fecha,
    cliente,
    codigoProducto: prod.codigo,
    producto: prod.nombre,
    cantidad,
    precioUnit,
    total: precioUnit * cantidad,
    vendedor,
    creadoPor: (sesionActual?.user || vendedor).toLowerCase(),
    nota,
    estado: "pendiente",
    pagadoPor: "",
    fechaPago: "",
    pagadaAt: null
  });

  saveDB(db);
  e.target.reset();
  document.getElementById("fiado-fecha").value = hoyISO();
  document.getElementById("fiado-cantidad").value = 1;
  document.getElementById("fiado-vendedor").value = (sesionActual?.user || "").toUpperCase();
  actualizarPrecioFiadoDesdeProducto();
  renderCierreInputs();
  renderTodo();
  toast(`Fiado registrado para ${cliente}`);
});

window.marcarFiadoPagado = function (id) {
  const f = (db.fiados || []).find((x) => String(x.id) === String(id));
  if (!f || f.estado === "pagada") return;
  f.estado = "pagada";
  f.fechaPago = hoyISO();
  f.pagadaAt = Date.now();
  f.pagadoPor = (sesionActual?.user || "VENDEDOR").toUpperCase();

  // Registrar el ingreso en ventas (sin volver a descontar stock)
  db.ventas.unshift({
    id: Date.now(),
    fecha: f.fechaPago,
    franja: "Pago fiado",
    producto: `${f.producto} (fiado a ${f.cliente})`,
    cantidad: f.cantidad,
    total: f.total,
    medioPago: "Efectivo (Pago fiado)",
    vendedor: f.vendedor || f.pagadoPor
  });

  saveDB(db);
  renderTodo();
  toast(`Fiado de ${f.cliente} marcado como pagado`);
};

document.querySelectorAll(".fiado-filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".fiado-filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    fiadoFiltroActivo = btn.dataset.fiadoFiltro;
    renderFiados();
  });
});

document.getElementById("fiado-buscar").addEventListener("input", renderFiados);

document.getElementById("bold-rapido-monto").addEventListener("input", actualizarPreviewBoldRapido);
document.getElementById("bold-rapido-monto").addEventListener("change", actualizarPreviewBoldRapido);

document.getElementById("cierre-monedas").addEventListener("input", actualizarPreviewCierre);
document.getElementById("cierre-efectivo").addEventListener("input", actualizarPreviewCierre);

// PAGO RÁPIDO BOLD (DESCUENTO AUTOMÁTICO)
document.getElementById("form-bold-rapido").addEventListener("submit", (e) => {
  e.preventDefault();
  const fecha = document.getElementById("bold-rapido-fecha").value;
  const monto = Number(document.getElementById("bold-rapido-monto").value) || 0;
  const franja = document.getElementById("bold-rapido-franja").value;
  const vendedor = document.getElementById("bold-rapido-vendedor").value.trim().toUpperCase();

  if (monto <= 0) return;
  const { unidades, resumenProductos } = descontarPorMontoBold(monto, fecha, franja, vendedor);

  saveDB(db);
  e.target.reset();
  document.getElementById("bold-rapido-fecha").value = hoyISO();
  renderCierreInputs();
  actualizarPreviewBoldRapido();
  renderTodo();
  toast(unidades > 0
    ? `Bold ${formatoCOP(monto)}: descontadas ${resumenProductos}`
    : `Bold ${formatoCOP(monto)} registrado`);
});

// CIERRE DE TURNO (MONEDAS, EFECTIVO Y STOCK RESTANTE)
document.getElementById("form-cierre-turno").addEventListener("submit", (e) => {
  e.preventDefault();
  const fecha = document.getElementById("cierre-fecha").value;
  const turno = document.getElementById("cierre-turno").value;
  const vendedor = document.getElementById("cierre-vendedor").value.trim().toUpperCase();
  const monedas = Number(document.getElementById("cierre-monedas").value) || 0;
  const efectivo = Number(document.getElementById("cierre-efectivo").value) || 0;
  const observaciones = document.getElementById("cierre-obs").value.trim();

  const conteoArepas = [];
  db.productos.forEach((p) => {
    const inp = document.getElementById(`cierre-stk-${p.codigo}`);
    if (inp && inp.value !== "") {
      const cant = Math.max(0, Number(inp.value) || 0);
      p.stock = cant;
      conteoArepas.push({ codigo: p.codigo, nombre: p.nombre, stock: cant });
    }
  });

  db.cierres.unshift({
    id: Date.now(),
    fecha,
    turno,
    vendedor,
    monedas,
    efectivo,
    totalCaja: monedas + efectivo,
    conteoArepas,
    observaciones,
    horaRegistro: new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
  });

  saveDB(db);
  e.target.reset();
  document.getElementById("cierre-fecha").value = hoyISO();
  document.getElementById("cierre-monedas").value = 0;
  document.getElementById("cierre-efectivo").value = 0;
  actualizarPreviewCierre();
  renderCierreInputs();
  renderTodo();
  toast("Cierre de turno guardado e inventario actualizado");
});

// MOSTRAR/OCULTAR PRECIO AL CREAR ITEM
document.getElementById("new-item-tipo").addEventListener("change", (e) => {
  document.getElementById("wrap-new-precio").classList.toggle("hidden", e.target.value !== "producto");
});

// VENTAS
document.getElementById("form-venta").addEventListener("submit", (e) => {
  e.preventDefault();
  const fecha = document.getElementById("venta-fecha").value;
  const franja = document.getElementById("venta-franja").value;
  const cod = document.getElementById("venta-producto").value;
  const cantidad = Number(document.getElementById("venta-cantidad").value);
  const precioUnit = Number(document.getElementById("venta-precio").value);
  const medioPago = document.getElementById("venta-pago").value;
  const vendedor = document.getElementById("venta-vendedor").value.trim().toUpperCase();

  const prod = db.productos.find((p) => p.codigo === cod);
  if (!prod || cantidad <= 0 || precioUnit < 0) return;

  prod.stock = Math.max(0, Number((prod.stock - cantidad).toFixed(2)));
  (prod.receta || []).forEach((r) => {
    const ins = db.insumos.find((i) => i.codigo === r.codigo);
    if (ins) ins.stock = Math.max(0, Number((ins.stock - r.cantidad * cantidad).toFixed(2)));
  });

  db.ventas.unshift({
    id: Date.now(),
    fecha,
    franja,
    producto: prod.nombre,
    cantidad,
    total: precioUnit * cantidad,
    medioPago,
    vendedor
  });

  saveDB(db);
  e.target.reset();
  document.getElementById("venta-fecha").value = hoyISO();
  document.getElementById("venta-cantidad").value = 1;
  actualizarPrecioDesdeProducto();
  renderTodo();
  toast("Venta registrada e insumos descontados");
});

// CREAR NUEVO PRODUCTO O INSUMO
document.getElementById("form-nuevo-item").addEventListener("submit", (e) => {
  e.preventDefault();
  const tipo = document.getElementById("new-item-tipo").value;
  const codigo = document.getElementById("new-item-codigo").value.trim().toUpperCase();
  const nombre = document.getElementById("new-item-nombre").value.trim();
  const unidad = document.getElementById("new-item-unidad").value.trim();
  const stock = Number(document.getElementById("new-item-stock").value) || 0;
  const stockMinimo = Number(document.getElementById("new-item-min").value) || 0;
  const precioVenta = Number(document.getElementById("new-item-precio").value) || 0;

  const existe = [...db.productos, ...db.insumos].some((x) => x.codigo === codigo);
  if (existe) {
    toast("Ya existe un item con ese código");
    return;
  }

  if (tipo === "producto") {
    db.productos.push({ codigo, nombre, precioVenta, stock, stockMinimo, unidad, receta: [] });
  } else {
    db.insumos.push({ codigo, nombre, stock, stockMinimo, unidad });
  }

  saveDB(db);
  e.target.reset();
  document.getElementById("new-item-unidad").value = "Unidad";
  document.getElementById("new-item-min").value = 5;
  document.getElementById("new-item-precio").value = 5000;
  llenarSelects();
  renderTodo();
  toast(`${nombre} agregado correctamente`);
});

// INVENTARIO (EDITAR STOCK, MINIMO Y PRECIO)
document.getElementById("form-entrada").addEventListener("submit", (e) => {
  e.preventDefault();
  const cod = document.getElementById("entrada-codigo").value;
  const cant = Number(document.getElementById("entrada-cantidad").value);
  const item = db.productos.find((p) => p.codigo === cod) || db.insumos.find((i) => i.codigo === cod);
  if (!item) return;
  item.stock = Math.max(0, Number((item.stock + cant).toFixed(2)));
  saveDB(db);
  e.target.reset();
  renderTodo();
  toast(`Stock actualizado: ${item.nombre}`);
});

window.guardarItemInventario = function (codigo) {
  const item = db.productos.find((p) => p.codigo === codigo) || db.insumos.find((i) => i.codigo === codigo);
  if (!item) return;
  item.stock = Number(document.getElementById(`stk-${codigo}`).value) || 0;
  item.stockMinimo = Number(document.getElementById(`min-${codigo}`).value) || 0;
  if (item.precioVenta !== undefined) {
    item.precioVenta = Number(document.getElementById(`prc-${codigo}`).value) || 0;
  }
  saveDB(db);
  llenarSelects();
  renderTodo();
  toast(`${item.nombre} actualizado`);
};

// GESTIONAR TRABAJADORES (AGREGAR / ELIMINAR)
document.getElementById("form-trabajador").addEventListener("submit", (e) => {
  e.preventDefault();
  const nombre = document.getElementById("nuevo-trabajador").value.trim().toUpperCase();
  if (!nombre) return;
  if (db.trabajadores.includes(nombre)) {
    toast("Ese trabajador ya existe");
    return;
  }
  db.trabajadores.push(nombre);
  saveDB(db);
  e.target.reset();
  llenarSelects();
  renderHorarios();
  toast(`Trabajador ${nombre} agregado`);
});

window.eliminarTrabajador = function (nombre) {
  if (!confirm(`¿Eliminar a ${nombre} del equipo y limpiar sus turnos?`)) return;
  db.trabajadores = db.trabajadores.filter((t) => t !== nombre);
  db.horario.forEach((fila) => {
    Object.keys(fila.dias).forEach((d) => {
      if (fila.dias[d] === nombre) fila.dias[d] = "";
    });
  });
  saveDB(db);
  llenarSelects();
  renderHorarios();
  toast(`${nombre} eliminado`);
};

// HORARIO EDITABLE
document.getElementById("btn-guardar-hora").addEventListener("click", () => {
  db.valorHora = Number(document.getElementById("valor-hora-input").value) || 8000;
  saveDB(db);
  renderHorarios();
  toast("Valor hora actualizado");
});

window.cambiarTurno = function (idx, dia, valor) {
  db.horario[idx].dias[dia] = valor;
  saveDB(db);
  renderHorarios();
  toast(`Turno ${dia} actualizado`);
};

// BOLD & USUARIOS
document.getElementById("form-bold").addEventListener("submit", (e) => {
  e.preventDefault();
  db.boldLink = document.getElementById("bold-url-input").value.trim();
  saveDB(db);
  actualizarBotonBold();
  toast("Link de Bold guardado");
});

const btnRefrescarBold = document.getElementById("btn-refrescar-bold");
if (btnRefrescarBold) {
  btnRefrescarBold.addEventListener("click", cargarVentasBold);
}

async function cargarVentasBold() {
  const tb = document.getElementById("tabla-ventas-bold");
  if (!tb) return;
  if (location.protocol === "file:") {
    tb.innerHTML = `<tr><td colspan="4" class="muted">Para ver los pagos del webhook, abre la app ejecutando <code>node server.js</code>.</td></tr>`;
    return;
  }
  try {
    const res = await fetch("/api/ventas-bold");
    if (!res.ok) throw new Error("Sin respuesta");
    const ventas = await res.json();
    let nuevas = 0;
    ventas.forEach((v) => {
      const key = String(v.id);
      if (!db.boldProcesados.includes(key) && (v.estado || "Aprobada") === "Aprobada") {
        descontarPorMontoBold(v.monto, v.fecha, "Bold auto", "BOLD WEBHOOK", `bold-${key}`);
        db.boldProcesados.push(key);
        nuevas++;
      }
    });
    if (nuevas > 0) {
      saveDB(db);
      renderDashboard();
      renderVentas();
      if (sesionActual?.role === "admin") {
        renderInventario();
        renderReportes();
      }
      toast(`${nuevas} pago(s) de Bold descontados del inventario`);
    }
    tb.innerHTML = ventas.length === 0
      ? `<tr><td colspan="4" class="muted">No hay ventas aprobadas por webhook todavía.</td></tr>`
      : ventas.map((v) => `
        <tr>
          <td>${v.id}</td>
          <td>${v.fecha}</td>
          <td>${formatoCOP(v.monto)}</td>
          <td><span class="badge ok">${v.estado || "Aprobada"}</span></td>
        </tr>`).join("");
  } catch {
    tb.innerHTML = `<tr><td colspan="4" class="muted">Backend Node.js no disponible. Inicia <code>node server.js</code> para recibir webhooks de Bold.</td></tr>`;
  }
}

document.getElementById("form-usuario").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = document.getElementById("new-user-name").value.trim();
  const pass = document.getElementById("new-user-pass").value;
  const role = document.getElementById("new-user-role").value;
  const genero = document.getElementById("new-user-genero").value;
  if (db.usuarios.some((u) => u.user.toLowerCase() === user.toLowerCase())) {
    toast("Ese usuario ya existe");
    return;
  }
  db.usuarios.push({ user, pass, role, genero });
  saveDB(db);
  e.target.reset();
  renderConfig();
  toast(`Usuario ${user} creado (${etiquetaRol({ role, genero })})`);
});

window.eliminarUsuario = function (user) {
  if (user === sesionActual.user) {
    toast("No puedes eliminar tu propio usuario activo");
    return;
  }
  db.usuarios = db.usuarios.filter((u) => u.user !== user);
  saveDB(db);
  renderConfig();
};

document.getElementById("btn-export-json").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `respaldo-arepa-${hoyISO()}.json`;
  a.click();
});

// REPORTES FILTRO
document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    periodoActivo = btn.dataset.periodo;
    renderReportes();
  });
});

document.getElementById("ranking-mes").addEventListener("change", renderRanking);

// RENDERS
function obtenerTrabajadorEnTurnoAhora() {
  const ahora = new Date();
  const mapaDias = { 1: "Lunes", 2: "Martes", 3: "Miercoles", 4: "Jueves", 5: "Viernes" };
  const dia = mapaDias[ahora.getDay()];
  if (!dia) return { dia: "Fin de semana", hora: "", trabajador: "" };

  const h = ahora.getHours();
  let indice = -1;
  if (h >= 8 && h < 21) {
    indice = h - 8; // 8:00 -> idx 0 ... 20:00 -> idx 12
  }
  const fila = indice >= 0 ? (db.horario || [])[indice] : null;
  if (!fila) return { dia, hora: "", trabajador: "" };
  return { dia, hora: fila.hora, trabajador: fila.dias?.[dia] || "" };
}

function renderTrabajadorActivo() {
  const titulo = document.getElementById("dash-trabajador-activo");
  const detalle = document.getElementById("dash-trabajador-detalle");
  const badge = document.getElementById("dash-trabajador-badge");
  if (!titulo || !detalle || !badge) return;

  const info = obtenerTrabajadorEnTurnoAhora();
  if (info.trabajador) {
    titulo.innerHTML = `<span class="online-dot"></span>${info.trabajador}`;
    detalle.textContent = `Turno actual: ${info.dia} · ${info.hora}`;
    badge.className = "badge ok";
    badge.textContent = "En turno";
  } else {
    titulo.textContent = "Sin turno programado ahora";
    detalle.textContent = info.hora ? `${info.dia} · ${info.hora} (libre)` : `${info.dia} · Fuera de horario (8:00 a. m. - 9:00 p. m.)`;
    badge.className = "badge low";
    badge.textContent = "Sin turno";
  }
}

function renderDashboard() {
  renderTrabajadorActivo();
  const hoy = hoyISO();
  const ventasHoy = db.ventas.filter((v) => v.fecha === hoy);
  const ingresosHoy = ventasHoy.reduce((s, v) => s + v.total, 0);
  const boldHoy = ventasHoy.filter((v) => v.medioPago.includes("Bold")).reduce((s, v) => s + v.total, 0);
  const arepasHoy = ventasHoy.reduce((s, v) => s + v.cantidad, 0);
  const alertas = [...db.productos, ...db.insumos].filter((x) => x.stock <= x.stockMinimo);

  document.getElementById("kpi-ingresos-hoy").textContent = formatoCOP(ingresosHoy);
  document.getElementById("kpi-bold-hoy").textContent = formatoCOP(boldHoy);
  document.getElementById("kpi-arepas-hoy").textContent = arepasHoy;
  document.getElementById("kpi-alertas").textContent = alertas.length;

  const fiadosVisiblesDash = obtenerFiadosVisibles();
  const pendientes = fiadosVisiblesDash.filter((f) => f.estado === "pendiente");
  const dashFiados = document.getElementById("kpi-dash-fiados");
  const dashFiadosTotal = document.getElementById("kpi-dash-fiados-total");
  if (dashFiados) dashFiados.textContent = pendientes.reduce((s, f) => s + (f.cantidad || 0), 0);
  if (dashFiadosTotal) {
    dashFiadosTotal.textContent = `${formatoCOP(pendientes.reduce((s, f) => s + (f.total || 0), 0))} por cobrar`;
  }

  const pct = Math.min(100, Math.round((arepasHoy / db.metaMinDiaria) * 100));
  document.getElementById("meta-progress").style.width = `${pct}%`;
  document.getElementById("meta-status").textContent = `${pct}% de la meta mínima (${arepasHoy} / ${db.metaMinDiaria})`;

  const ul = document.getElementById("lista-alertas");
  ul.innerHTML = alertas.length === 0
    ? `<li class="muted">Todo el inventario está por encima del mínimo.</li>`
    : alertas.map((a) => `<li class="low">${a.codigo} - ${a.nombre}: quedan ${a.stock} ${a.unidad} (mín ${a.stockMinimo})</li>`).join("");

  renderTendencia();
}

const fechaLocalISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function renderTendencia() {
  const cont = document.getElementById("grafica-tendencia");
  const datos = [];
  const hoy = new Date();

  if (tendenciaActiva === "semanal") {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(hoy);
      d.setDate(hoy.getDate() - i);
      const iso = fechaLocalISO(d);
      const label = d.toLocaleDateString("es-CO", { weekday: "short", day: "numeric" });
      const total = db.ventas.filter((v) => v.fecha === iso).reduce((s, v) => s + v.total, 0);
      datos.push({ label, total });
    }
  } else {
    for (let i = 3; i >= 0; i--) {
      const inicio = new Date(hoy);
      inicio.setDate(hoy.getDate() - (i * 7 + 6));
      const fin = new Date(hoy);
      fin.setDate(hoy.getDate() - i * 7);
      const isoIni = fechaLocalISO(inicio);
      const isoFin = fechaLocalISO(fin);
      const total = db.ventas
        .filter((v) => v.fecha >= isoIni && v.fecha <= isoFin)
        .reduce((s, v) => s + v.total, 0);
      datos.push({ label: i === 0 ? "Esta sem." : `Hace ${i} sem.`, total });
    }
  }

  const maxVal = Math.max(...datos.map((x) => x.total), 1);
  cont.innerHTML = datos.map((item) => {
    const pct = item.total > 0 ? Math.max(8, Math.round((item.total / maxVal) * 100)) : 4;
    return `
      <div class="trend-col">
        <span class="trend-value">${item.total > 0 ? formatoCOP(item.total) : "$0"}</span>
        <div class="trend-bar ${item.total === 0 ? "empty" : ""}" style="height:${pct}%;"></div>
        <span class="trend-label">${item.label}</span>
      </div>`;
  }).join("");
}

function renderVentas() {
  const hoy = hoyISO();
  const ventasHoy = db.ventas.filter((v) => v.fecha === hoy);
  const tb = document.getElementById("tabla-ultimas-ventas");
  tb.innerHTML = ventasHoy.length === 0
    ? `<tr><td colspan="7" class="muted">Sin ventas registradas hoy (${hoy}).</td></tr>`
    : ventasHoy.map((v) => `
      <tr>
        <td>${v.fecha}</td><td>${v.franja}</td><td>${v.producto}</td>
        <td>${v.cantidad}</td><td>${formatoCOP(v.total)}</td>
        <td>${v.medioPago}</td><td>${v.vendedor}</td>
      </tr>`).join("");

  const cierresHoy = (db.cierres || []).filter((c) => c.fecha === hoy);
  const tbCierres = document.getElementById("tabla-ultimos-cierres");
  if (tbCierres) {
    tbCierres.innerHTML = cierresHoy.length === 0
      ? `<tr><td colspan="7" class="muted">Sin cierres de turno registrados hoy (${hoy}).</td></tr>`
      : cierresHoy.map((c) => {
        const resumenStock = (c.conteoArepas || []).map((a) => `${a.nombre}: <strong>${a.stock}</strong>`).join(" | ") || "—";
        return `
          <tr>
            <td>${c.fecha}</td>
            <td>${c.turno}</td>
            <td>${c.vendedor}</td>
            <td>${formatoCOP(c.monedas)}</td>
            <td>${formatoCOP(c.efectivo)}</td>
            <td><strong>${formatoCOP(c.totalCaja)}</strong></td>
            <td>${resumenStock}</td>
          </tr>`;
      }).join("");
  }
}

function renderHorarios() {
  const esAdmin = sesionActual && sesionActual.role === "admin";
  const dias = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes"];

  // Chips de trabajadores con botón eliminar
  const chipsCont = document.getElementById("chips-trabajadores");
  if (chipsCont) {
    chipsCont.innerHTML = db.trabajadores.filter(Boolean).map((t) => {
      const c = colorTrabajador(t);
      return `<span class="worker-chip" style="background:${c.bg};color:${c.text};border-color:${c.border};">
        ${t} <button type="button" title="Eliminar ${t}" onclick="eliminarTrabajador('${t}')">×</button>
      </span>`;
    }).join("");
  }

  const tb = document.getElementById("tabla-horario");
  tb.innerHTML = db.horario.map((fila, idx) => `
    <tr>
      <td><strong>${fila.hora}</strong></td>
      ${dias.map((d) => {
        const val = fila.dias[d] || "";
        const c = colorTrabajador(val);
        if (!esAdmin) {
          return `<td>${val ? `<span class="schedule-pill" style="background:${c.bg};color:${c.text};border:1px solid ${c.border};">${val}</span>` : "—"}</td>`;
        }
        return `<td>
          <select onchange="cambiarTurno(${idx}, '${d}', this.value)" style="background:${c.bg};color:${c.text};border-color:${c.border};">
            ${db.trabajadores.map((t) => `<option value="${t}" ${t === val ? "selected" : ""}>${t || "— Libre —"}</option>`).join("")}
          </select>
        </td>`;
      }).join("")}
    </tr>
  `).join("");

  const conteo = {};
  db.trabajadores.filter(Boolean).forEach((t) => (conteo[t] = 0));
  db.horario.forEach((fila) => {
    dias.forEach((d) => {
      const t = fila.dias[d];
      if (t) conteo[t] = (conteo[t] || 0) + 1;
    });
  });

  let totalHoras = 0;
  let totalPago = 0;
  const rows = Object.entries(conteo).map(([nombre, horas]) => {
    const pago = horas * db.valorHora;
    const c = colorTrabajador(nombre);
    totalHoras += horas;
    totalPago += pago;
    return `<tr>
      <td><span class="schedule-pill" style="background:${c.bg};color:${c.text};border:1px solid ${c.border};">${nombre}</span></td>
      <td>${horas} h</td>
      <td>${formatoCOP(pago)}</td>
    </tr>`;
  });

  rows.push(`
    <tr style="background:#fafaf9; font-weight:700;">
      <td>TOTAL</td><td>${totalHoras} h</td><td>${formatoCOP(totalPago)}</td>
    </tr>
  `);
  document.getElementById("tabla-nomina").innerHTML = rows.join("");
}

function renderInventario() {
  const todos = [
    ...db.productos.map((p) => ({ ...p, tipo: "Producto" })),
    ...db.insumos.map((i) => ({ ...i, tipo: "Insumo" }))
  ];
  document.getElementById("tabla-inventario").innerHTML = todos.map((item) => {
    const bajo = item.stock <= item.stockMinimo;
    const precioCell = item.precioVenta !== undefined
      ? `<input type="number" id="prc-${item.codigo}" value="${item.precioVenta}" style="width:90px;">`
      : `<span class="muted">—</span>`;
    return `
      <tr>
        <td>${item.codigo}</td>
        <td>${item.tipo}</td>
        <td>${item.nombre}</td>
        <td><input type="number" step="any" id="stk-${item.codigo}" value="${item.stock}" style="width:80px;"></td>
        <td><input type="number" step="any" id="min-${item.codigo}" value="${item.stockMinimo}" style="width:75px;"></td>
        <td>${item.unidad}</td>
        <td>${precioCell}</td>
        <td><span class="badge ${bajo ? "low" : "ok"}">${bajo ? "Bajo" : "OK"}</span></td>
        <td><button class="btn-primary btn-sm" onclick="guardarItemInventario('${item.codigo}')">Guardar</button></td>
      </tr>`;
  }).join("");
}

function renderReportes() {
  const hoy = hoyISO();
  const ahora = new Date(hoy + "T00:00:00");
  const mes = mesActualISO();
  const anio = String(ahora.getFullYear());

  const coincidePeriodo = (fechaStr) => {
    if (!fechaStr) return false;
    if (periodoActivo === "semanal") {
      const f = new Date(fechaStr + "T00:00:00");
      const diff = (ahora - f) / 86400000;
      return diff >= 0 && diff < 7;
    }
    if (periodoActivo === "mensual") return fechaStr.startsWith(mes);
    return fechaStr.startsWith(anio);
  };

  const labelEl = document.getElementById("rep-periodo-label");
  if (labelEl) {
    if (periodoActivo === "semanal") {
      const inicio = new Date(ahora);
      inicio.setDate(ahora.getDate() - 6);
      const iniISO = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, "0")}-${String(inicio.getDate()).padStart(2, "0")}`;
      labelEl.textContent = `Mostrando: Últimos 7 días (${iniISO} al ${hoy})`;
    } else if (periodoActivo === "mensual") {
      const nombreMes = ahora.toLocaleDateString("es-CO", { month: "long", year: "numeric" });
      labelEl.textContent = `Mostrando: Mes actual (${nombreMes})`;
    } else {
      labelEl.textContent = `Mostrando: Año actual (${anio})`;
    }
  }

  const filtradas = db.ventas.filter((v) => coincidePeriodo(v.fecha));
  const cierresFiltrados = (db.cierres || []).filter((c) => coincidePeriodo(c.fecha));

  document.getElementById("rep-ingresos").textContent = formatoCOP(filtradas.reduce((s, v) => s + v.total, 0));
  document.getElementById("rep-unidades").textContent = filtradas.reduce((s, v) => s + v.cantidad, 0);
  document.getElementById("rep-bold").textContent = formatoCOP(
    filtradas.filter((v) => v.medioPago.includes("Bold")).reduce((s, v) => s + v.total, 0)
  );
  const repCierresTotal = document.getElementById("rep-cierres-total");
  if (repCierresTotal) {
    repCierresTotal.textContent = formatoCOP(cierresFiltrados.reduce((s, c) => s + (c.totalCaja || 0), 0));
  }

  const porPago = {};
  filtradas.forEach((v) => {
    if (!porPago[v.medioPago]) porPago[v.medioPago] = { und: 0, total: 0 };
    porPago[v.medioPago].und += v.cantidad;
    porPago[v.medioPago].total += v.total;
  });

  document.getElementById("tabla-reporte-pagos").innerHTML =
    Object.keys(porPago).length === 0
      ? `<tr><td colspan="3" class="muted">Sin ventas en este período.</td></tr>`
      : Object.entries(porPago).map(([k, d]) => `<tr><td>${k}</td><td>${d.und}</td><td>${formatoCOP(d.total)}</td></tr>`).join("");

  const tbRepCierres = document.getElementById("tabla-reporte-cierres");
  if (tbRepCierres) {
    tbRepCierres.innerHTML = cierresFiltrados.length === 0
      ? `<tr><td colspan="7" class="muted">Sin cierres de turno en este período.</td></tr>`
      : cierresFiltrados.map((c) => {
        const resumenStock = (c.conteoArepas || []).map((a) => `${a.nombre}: <strong>${a.stock}</strong>`).join(" | ") || "—";
        return `
          <tr>
            <td>${c.fecha}</td>
            <td>${c.turno}</td>
            <td>${c.vendedor}</td>
            <td>${formatoCOP(c.monedas)}</td>
            <td>${formatoCOP(c.efectivo)}</td>
            <td><strong>${formatoCOP(c.totalCaja)}</strong></td>
            <td>${resumenStock}</td>
          </tr>`;
      }).join("");
  }

  const tbRepVentas = document.getElementById("tabla-reporte-ventas");
  if (tbRepVentas) {
    tbRepVentas.innerHTML = filtradas.length === 0
      ? `<tr><td colspan="7" class="muted">Sin ventas registradas en este período.</td></tr>`
      : filtradas.map((v) => `
        <tr>
          <td>${v.fecha}</td><td>${v.franja}</td><td>${v.producto}</td>
          <td>${v.cantidad}</td><td>${formatoCOP(v.total)}</td>
          <td>${v.medioPago}</td><td>${v.vendedor}</td>
        </tr>`).join("");
  }
}

function renderRanking() {
  const mes = document.getElementById("ranking-mes").value || mesActualISO();
  const ventasMes = db.ventas.filter((v) => v.fecha.startsWith(mes));
  const totalUnd = ventasMes.reduce((s, v) => s + v.cantidad, 0);

  const porVend = {};
  ventasMes.forEach((v) => {
    const n = v.vendedor || "Sin nombre";
    if (!porVend[n]) porVend[n] = { und: 0, total: 0 };
    porVend[n].und += v.cantidad;
    porVend[n].total += v.total;
  });

  const ranking = Object.entries(porVend).sort((a, b) => b[1].und - a[1].und);
  document.getElementById("tabla-ranking").innerHTML = ranking.length === 0
    ? `<tr><td colspan="5" class="muted">Sin ventas registradas en ${mes}.</td></tr>`
    : ranking.map(([nom, d], i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${nom}</strong></td>
        <td>${d.und}</td>
        <td>${formatoCOP(d.total)}</td>
        <td>${totalUnd ? ((d.und / totalUnd) * 100).toFixed(1) : 0}%</td>
      </tr>`).join("");
}

const AVATARES_PRESET = [
  "🫓", "👨‍🍳", "👩‍🍳", "🧑‍💼",
  "😎", "😊", "🤩", "🥳",
  "⭐", "🔥", "💪", "🎯",
  "🧀", "☕", "🧡", "🚀"
];

function renderAvatarElemento(el, usuario) {
  if (!el || !usuario) return;
  const av = usuario.avatar || "";
  if (av.startsWith("data:image/")) {
    el.innerHTML = `<img src="${av}" alt="${usuario.user}">`;
  } else if (av) {
    el.textContent = av;
  } else {
    el.textContent = (usuario.user || "U").charAt(0).toUpperCase();
  }
}

function guardarAvatarUsuario(valor) {
  if (!sesionActual) return;
  sesionActual.avatar = valor;
  const enDb = db.usuarios.find((u) => u.user === sesionActual.user);
  if (enDb) enDb.avatar = valor;
  saveDB(db);
  renderAvatarElemento(document.getElementById("active-user-avatar"), sesionActual);
  renderAvatarElemento(document.getElementById("modal-avatar-preview"), sesionActual);
  if (sesionActual.role === "admin") renderConfig();
}

const modalAvatar = document.getElementById("modal-avatar");
const abrirModalAvatar = () => {
  if (!sesionActual) return;
  renderAvatarElemento(document.getElementById("modal-avatar-preview"), sesionActual);
  const cont = document.getElementById("avatar-presets");
  cont.innerHTML = AVATARES_PRESET.map(
    (emoji) => `<button type="button" class="avatar-preset-btn" data-emoji="${emoji}">${emoji}</button>`
  ).join("");
  cont.querySelectorAll(".avatar-preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      guardarAvatarUsuario(btn.dataset.emoji);
      toast("Avatar actualizado");
    });
  });
  modalAvatar.classList.remove("hidden");
};
const cerrarModalAvatar = () => modalAvatar.classList.add("hidden");

document.getElementById("btn-open-avatar").addEventListener("click", abrirModalAvatar);
document.getElementById("btn-close-avatar").addEventListener("click", cerrarModalAvatar);
document.getElementById("btn-done-avatar").addEventListener("click", cerrarModalAvatar);
modalAvatar.addEventListener("click", (e) => {
  if (e.target === modalAvatar) cerrarModalAvatar();
});

document.getElementById("btn-remove-avatar").addEventListener("click", () => {
  guardarAvatarUsuario("");
  document.getElementById("avatar-file-input").value = "";
  toast("Foto de perfil quitada");
});

document.getElementById("avatar-file-input").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast("Selecciona un archivo de imagen válido");
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const size = 160;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const lado = Math.min(img.width, img.height);
      const sx = (img.width - lado) / 2;
      const sy = (img.height - lado) / 2;
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, size, size);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      guardarAvatarUsuario(dataUrl);
      toast("Foto de perfil actualizada");
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

window.cambiarGeneroUsuario = function (user, genero) {
  const enDb = db.usuarios.find((u) => u.user === user);
  if (!enDb) return;
  enDb.genero = genero;
  if (sesionActual && sesionActual.user === user) {
    sesionActual.genero = genero;
    document.getElementById("active-user-role").textContent = etiquetaRol(sesionActual);
  }
  saveDB(db);
  renderConfig();
  toast(`Género actualizado: ${etiquetaRol(enDb)}`);
};

function renderConfig() {
  document.getElementById("tabla-usuarios").innerHTML = db.usuarios.map((u) => {
    const avatarHtml = u.avatar && u.avatar.startsWith("data:image/")
      ? `<span class="avatar-circle avatar-sm"><img src="${u.avatar}" alt="${u.user}"></span>`
      : `<span class="avatar-circle avatar-sm">${u.avatar || (u.user || "U").charAt(0).toUpperCase()}</span>`;
    const g = u.genero === "femenino" ? "femenino" : "masculino";
    const rolClase = u.role === "admin" ? "role-admin" : (g === "femenino" ? "role-vendedora" : "role-vendedor");
    const enLineaHtml = u.enLinea
      ? `<span class="online-dot" title="Sesión activa"></span>`
      : "";
    const accesoTxt = u.ultimoAcceso ? `<br><small class="muted">Últ. acceso: ${u.ultimoAcceso}</small>` : "";
    return `
      <tr>
        <td><div class="user-cell">${avatarHtml}<div>${enLineaHtml}<strong>${u.user}</strong>${accesoTxt}</div></div></td>
        <td><span class="role-pill ${rolClase}">${etiquetaRol(u)}</span></td>
        <td>
          <select onchange="cambiarGeneroUsuario('${u.user}', this.value)" style="padding:0.25rem 0.45rem; font-size:0.82rem;">
            <option value="masculino" ${g === "masculino" ? "selected" : ""}>Masculino</option>
            <option value="femenino" ${g === "femenino" ? "selected" : ""}>Femenino</option>
          </select>
        </td>
        <td><button class="btn-danger-outline btn-sm" onclick="eliminarUsuario('${u.user}')">Eliminar</button></td>
      </tr>`;
  }).join("");
  renderLogo();
  cargarVentasBold();
}

function obtenerFiadosVisibles() {
  const ahora = Date.now();
  const DIA_MS = 24 * 60 * 60 * 1000;
  const esAdmin = sesionActual && sesionActual.role === "admin";

  return (db.fiados || []).filter((f) => {
    // Admin / Propietario SIEMPRE ve todo el historial completo
    if (esAdmin) return true;
    // Vendedor: oculta solo los pagados con más de 24 horas (los pendientes SÍ los ven todos para poder cobrarlos)
    if (f.estado === "pagada") {
      const ts = f.pagadaAt || (f.fechaPago ? new Date(f.fechaPago + "T00:00:00").getTime() : 0);
      if (ts && ahora - ts >= DIA_MS) return false;
    }
    return true;
  });
}

function renderFiados() {
  const esAdmin = sesionActual && sesionActual.role === "admin";
  const todos = obtenerFiadosVisibles();
  const pendientes = todos.filter((f) => f.estado === "pendiente");
  const pagadas = todos.filter((f) => f.estado === "pagada");

  document.getElementById("kpi-fiados-und").textContent = pendientes.reduce((s, f) => s + (f.cantidad || 0), 0);
  document.getElementById("kpi-fiados-total").textContent = formatoCOP(pendientes.reduce((s, f) => s + (f.total || 0), 0));
  document.getElementById("kpi-fiados-pagados").textContent = pagadas.length;

  const q = (document.getElementById("fiado-buscar")?.value || "").trim().toLowerCase();
  const filtrados = todos.filter((f) => {
    if (fiadoFiltroActivo !== "todos" && f.estado !== fiadoFiltroActivo) return false;
    if (!q) return true;
    return (
      (f.cliente || "").toLowerCase().includes(q) ||
      (esAdmin && (f.vendedor || "").toLowerCase().includes(q)) ||
      (f.producto || "").toLowerCase().includes(q)
    );
  });

  const tb = document.getElementById("tabla-fiados");
  const colSpan = esAdmin ? 8 : 7;
  tb.innerHTML = filtrados.length === 0
    ? `<tr><td colspan="${colSpan}" class="muted">No hay fiados en esta vista.</td></tr>`
    : filtrados.map((f) => {
      const esPend = f.estado === "pendiente";
      const badge = esPend
        ? `<span class="badge low">Pendiente</span>`
        : `<span class="badge ok">Pagada</span>`;
      const accion = esPend
        ? `<button type="button" class="btn-success btn-sm" onclick="marcarFiadoPagado('${f.id}')">Cobrar</button>`
        : `<small class="muted">${esAdmin ? `Cobrado por: ${f.pagadoPor}<br>` : ""}${f.fechaPago}</small>`;
      const notaHtml = f.nota ? `<br><small class="muted">${f.nota}</small>` : "";
      const colVendedor = esAdmin ? `<td>${f.vendedor}</td>` : "";
      return `
        <tr>
          <td>${f.fecha}</td>
          <td><strong>${f.cliente}</strong>${notaHtml}</td>
          <td>${f.producto}</td>
          <td>${f.cantidad}</td>
          <td>${formatoCOP(f.total)}</td>
          ${colVendedor}
          <td>${badge}</td>
          <td>${accion}</td>
        </tr>`;
    }).join("");
}

function renderTodo() {
  if (!sesionActual) return;
  renderDashboard();
  renderVentas();
  renderFiados();
  renderHorarios();
  if (sesionActual.role === "admin") {
    renderInventario();
    renderReportes();
    renderRanking();
    renderConfig();
  }
}
