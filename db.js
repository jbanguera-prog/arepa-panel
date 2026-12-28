const DB_KEY = "arepa_chaza_pro_v3";

const PALETA_CALIDA = [
  { bg: "#ffedd5", text: "#9a3412", border: "#fdba74" }, // Naranja durazno
  { bg: "#fef3c7", text: "#92400e", border: "#fcd34d" }, // Ámbar miel
  { bg: "#fee2e2", text: "#991b1b", border: "#fca5a5" }, // Coral suave
  { bg: "#fce7f3", text: "#9d174d", border: "#f9a8d4" }, // Terracota rosado
  { bg: "#ecfccb", text: "#3f6212", border: "#bef264" }, // Oliva cálido
  { bg: "#e0e7ff", text: "#3730a3", border: "#c7d2fe" }, // Lavanda suave
  { bg: "#fae8ff", text: "#86198f", border: "#f0abfc" }, // Malva
  { bg: "#f5f5f4", text: "#44403c", border: "#d6d3d1" }  // Arena
];

const DEFAULT_DB = {
  metaMinDiaria: 130,
  metaMaxDiaria: 150,
  valorHora: 8000,
  boldLink: "",
  logo: "",
  usuarios: [
    { user: "propietario", pass: "arepa2026", role: "admin" },
    { user: "jaider", pass: "jaider2026", role: "admin" },
    { user: "vendedor", pass: "1234", role: "vendedor" }
  ],
  trabajadores: ["", "ZAMORA", "KAROLINA", "MARIA", "JOJOA", "JAIDER", "CATALINA", "ISABELLA"],
  horario: [
    { hora: "8:00 - 9:00", dias: { Lunes: "ZAMORA", Martes: "KAROLINA", Miercoles: "MARIA", Jueves: "KAROLINA", Viernes: "JOJOA" } },
    { hora: "9:00 - 10:00", dias: { Lunes: "ZAMORA", Martes: "KAROLINA", Miercoles: "MARIA", Jueves: "KAROLINA", Viernes: "JOJOA" } },
    { hora: "10:00 - 11:00", dias: { Lunes: "ZAMORA", Martes: "KAROLINA", Miercoles: "MARIA", Jueves: "KAROLINA", Viernes: "JOJOA" } },
    { hora: "11:00 - 12:00", dias: { Lunes: "", Martes: "KAROLINA", Miercoles: "MARIA", Jueves: "MARIA", Viernes: "ZAMORA" } },
    { hora: "12:00 - 1:00", dias: { Lunes: "", Martes: "KAROLINA", Miercoles: "MARIA", Jueves: "MARIA", Viernes: "ZAMORA" } },
    { hora: "ALMUERZO 1:00 - 2:00", dias: { Lunes: "", Martes: "", Miercoles: "", Jueves: "", Viernes: "ZAMORA" } },
    { hora: "2:00 - 3:00", dias: { Lunes: "ZAMORA", Martes: "JOJOA", Miercoles: "JOJOA", Jueves: "JOJOA", Viernes: "ZAMORA" } },
    { hora: "3:00 - 4:00", dias: { Lunes: "ZAMORA", Martes: "JOJOA", Miercoles: "JOJOA", Jueves: "JOJOA", Viernes: "ZAMORA" } },
    { hora: "4:00 - 5:00", dias: { Lunes: "ZAMORA", Martes: "JOJOA", Miercoles: "JOJOA", Jueves: "JOJOA", Viernes: "" } },
    { hora: "5:00 - 6:00", dias: { Lunes: "JAIDER", Martes: "JAIDER", Miercoles: "JAIDER", Jueves: "JAIDER", Viernes: "" } },
    { hora: "6:00 - 7:00", dias: { Lunes: "ZAMORA", Martes: "ZAMORA", Miercoles: "JAIDER", Jueves: "CATALINA", Viernes: "CATALINA" } },
    { hora: "7:00 - 8:00", dias: { Lunes: "ZAMORA", Martes: "ZAMORA", Miercoles: "JAIDER", Jueves: "CATALINA", Viernes: "CATALINA" } },
    { hora: "8:00 - 9:00", dias: { Lunes: "JAIDER", Martes: "JAIDER", Miercoles: "JAIDER", Jueves: "CATALINA", Viernes: "CATALINA" } }
  ],
  productos: [
    {
      codigo: "PRO-001",
      nombre: "Arepa de queso",
      precioVenta: 5000,
      stock: 60,
      stockMinimo: 20,
      unidad: "Unidad",
      receta: [
        { codigo: "INS-002", cantidad: 1 },
        { codigo: "INS-006", cantidad: 3 },
        { codigo: "INS-007", cantidad: 8.33 }
      ]
    },
    {
      codigo: "PRO-002",
      nombre: "Arepa de jamón y queso",
      precioVenta: 5000,
      stock: 50,
      stockMinimo: 20,
      unidad: "Unidad",
      receta: [
        { codigo: "INS-002", cantidad: 1 },
        { codigo: "INS-006", cantidad: 2 },
        { codigo: "INS-007", cantidad: 8.33 }
      ]
    },
    {
      codigo: "PRO-003",
      nombre: "Arepa de queso con bocadillo",
      precioVenta: 5000,
      stock: 40,
      stockMinimo: 15,
      unidad: "Unidad",
      receta: [
        { codigo: "INS-002", cantidad: 1 },
        { codigo: "INS-006", cantidad: 3 },
        { codigo: "INS-007", cantidad: 8.33 }
      ]
    },
    {
      codigo: "PRO-004",
      nombre: "Paquete de arepa",
      precioVenta: 15000,
      stock: 20,
      stockMinimo: 5,
      unidad: "Paquete",
      receta: []
    }
  ],
  insumos: [
    { codigo: "INS-001", nombre: "Briquetas", stock: 3, stockMinimo: 1, unidad: "Caja" },
    { codigo: "INS-002", nombre: "Plásticos para arepas", stock: 1000, stockMinimo: 200, unidad: "Unidad" },
    { codigo: "INS-003", nombre: "Vasos plásticos para gaseosa", stock: 125, stockMinimo: 25, unidad: "Unidad" },
    { codigo: "INS-004", nombre: "Café", stock: 454, stockMinimo: 100, unidad: "Gramo" },
    { codigo: "INS-005", nombre: "Vasos de cartón", stock: 125, stockMinimo: 25, unidad: "Unidad" },
    { codigo: "INS-006", nombre: "Servilletas", stock: 500, stockMinimo: 100, unidad: "Unidad" },
    { codigo: "INS-007", nombre: "Mantequilla", stock: 1000, stockMinimo: 250, unidad: "Gramo" }
  ],
  ventas: [],
  cierres: [],
  fiados: [],
  boldProcesados: []
};

function loadDB() {
  const saved = localStorage.getItem(DB_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.productos)) parsed.productos = JSON.parse(JSON.stringify(DEFAULT_DB.productos));
    if (!parsed.productos.some((p) => p.codigo === "PRO-004")) {
      parsed.productos.push({
        codigo: "PRO-004",
        nombre: "Paquete de arepa",
        precioVenta: 15000,
        stock: 20,
        stockMinimo: 5,
        unidad: "Paquete",
        receta: []
      });
    }
    if (!Array.isArray(parsed.ventas)) parsed.ventas = [];
    if (!Array.isArray(parsed.cierres)) parsed.cierres = [];
    if (!Array.isArray(parsed.fiados)) parsed.fiados = [];
    if (!Array.isArray(parsed.boldProcesados)) parsed.boldProcesados = [];
    return parsed;
  }
  localStorage.setItem(DB_KEY, JSON.stringify(DEFAULT_DB));
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}
