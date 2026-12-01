import type { Seo } from "./types";

/*
  Vacantes abiertas. Para publicar otra, agrega un objeto a VACANTES: la página, la tarjeta de /trabajo,
  el JSON-LD, el mapa del sitio y el sitemap se generan solos. Para cerrar una, pon `activa: false`
  (deja de aparecer y su URL responde 404) o bórrala. Sin vacantes activas, /trabajo muestra el estado vacío.

  Nota: el formulario y el correo de notificación están escritos para esta vacante (preguntas de Excel,
  sábado presencial y honorarios). Una vacante con preguntas distintas necesita su propio esquema en
  src/lib/jobs/schema.ts.
*/

export type VacanteDato = { label: string; value: string };
export type VacanteBloque = { title: string; items: string[] };

export type Vacante = {
  /** Fragmento de la URL: /trabajo/{id}. También identifica la vacante en el formulario. */
  id: string;
  activa: boolean;
  titulo: string;
  /** Línea corta de la tarjeta en /trabajo. */
  tarjeta: string;
  modalidad: string;
  esquema: string;
  /** Fecha de publicación (ISO). */
  publicada: string;
  /** Fecha límite para postularse (ISO). Editar al renovar la publicación; alimenta validThrough del JSON-LD. */
  validaHasta: string;
  /** Rango de honorarios mensuales en MXN, para los datos estructurados. */
  honorarios: { min: number; max: number };
  resumen: string;
  datos: VacanteDato[];
  responsabilidades: VacanteBloque[];
  requisitos: string[];
  deseable: string[];
  proceso: { title: string; desc: string }[];
  seo: Seo;
};

export const CULTURA = {
  titulo: "Crece con nosotros.",
  parrafos: [
    "Aurhora Agency es una empresa nueva y tiene muchas ganas de crecer. Por eso buscamos personas que quieran crecer con nosotros.",
    "Nuestra cultura es ayudar a cada persona a crecer junto con la empresa. Si Aurhora avanza, queremos que quienes la construyen avancen con ella.",
    "Somos una empresa de tecnología con tres unidades: Digital, Integra y Facilities. Hoy la posición que abrimos es remota, y a futuro queremos llegar a un esquema híbrido.",
  ],
};

export const VACANTES: Vacante[] = [
  {
    id: "auxiliar-administrativo",
    activa: true,
    titulo: "Auxiliar administrativo(a)",
    tarjeta: "Lleva la operación del día a día: proveedores, cobranza, gastos, inventario y atención a clientes.",
    modalidad: "100% remoto, con un sábado presencial a la semana",
    esquema: "Honorarios mensuales de $7,000 a $10,000 MXN",
    publicada: "2026-11-30",
    validaHasta: "2026-12-31",
    honorarios: { min: 7000, max: 10000 },
    resumen:
      "Aurhora está en etapa de creación y necesita una persona administrativa que lleve la operación del día a día: proveedores, cobranza, gastos, inventario y atención a clientes. No buscamos a alguien experta en todo, sino a una persona ordenada, con bases sólidas de administración y Excel y con nociones de tecnología, que aprenda rápido y mantenga todo bajo control.",
    datos: [
      { label: "Modalidad", value: "100% remoto, con un sábado presencial a la semana en la zona Roma/Polanco (cowork)" },
      { label: "Horario", value: "Lunes a viernes de 9:00 a 18:00 (1 hora de comida), remoto. Sábados de 9:00 a 14:00, presencial. En total, 45 horas semanales" },
      { label: "Esquema", value: "Honorarios mensuales de $7,000 a $10,000 MXN, según competencias. Sin prestaciones por el momento" },
      { label: "Equipo de trabajo", value: "Lo proporciona Aurhora" },
      { label: "Reporta a", value: "Aldhair Gómez, CEO & Founder" },
    ],
    responsabilidades: [
      { title: "Proveedores", items: ["Buscar y comparar cotizaciones.", "Identificar nuevos proveedores y darlos de alta.", "Dar seguimiento a pedidos y entregas.", "Mantener un directorio actualizado."] },
      { title: "Cobranza", items: ["Registrar pagos y anticipos por cliente y proyecto.", "Dar seguimiento a saldos pendientes y recordar pagos vencidos.", "Mantener el estado de cuenta de cada cliente."] },
      { title: "Gastos y facturación", items: ["Controlar los gastos del negocio y por proyecto.", "Organizar las facturas emitidas y recibidas con sus comprobantes.", "Preparar la información mensual para el contador."] },
      { title: "Inventario y activos", items: ["Controlar activos, equipos, herramientas, compras e insumos.", "Registrar entradas y salidas, y avisar cuándo reponer.", "Hacer conteos periódicos."] },
      { title: "Atención a clientes", items: ["Responder llamadas y mensajes (WhatsApp, correo y teléfono).", "Dar seguimiento a las cotizaciones hasta cerrar o descartar.", "Registrar cada contacto y avisar de las oportunidades."] },
    ],
    requisitos: [
      "Excel intermedio-avanzado (BUSCARV/BUSCARX, SI, SUMAR.SI, tablas dinámicas).",
      "Mínimo 1 año de experiencia en un puesto administrativo, de auxiliar contable o de compras.",
      "Conocimiento básico de facturación en México (CFDI, complementos de pago, notas de crédito).",
      "Redacción clara por escrito para correo y WhatsApp.",
      "Nociones básicas de inteligencia artificial y de tecnología en general.",
      "Disponibilidad para trabajar presencial los sábados de 9:00 a 14:00 en Roma/Polanco.",
      "Internet estable en casa.",
    ],
    deseable: [
      "Experiencia con ERP, CRM, Zoho o Google Workspace.",
      "Experiencia en empresas de servicios, instalaciones o proyectos.",
      "Experiencia dando de alta proveedores.",
    ],
    proceso: [
      { title: "Revisión de CV", desc: "Leemos tu CV y tus respuestas del formulario." },
      { title: "Prueba corta", desc: "Una prueba breve de Excel y un caso práctico." },
      { title: "Entrevista", desc: "Conversas con Aldhair Gómez, CEO & Founder." },
      { title: "Periodo de prueba", desc: "De hasta 30 días, para conocernos trabajando." },
    ],
    seo: {
      title: "Vacante: auxiliar administrativo(a) remoto | Aurhora Agency",
      description: "Vacante remota de auxiliar administrativo(a) en Aurhora Agency: proveedores, cobranza, gastos, inventario y atención a clientes. Honorarios de $7,000 a $10,000 MXN al mes. Postúlate en línea.",
      slug: "/trabajo/auxiliar-administrativo",
      keywords: ["vacante auxiliar administrativo remoto", "trabajo administrativo remoto México", "empleo auxiliar administrativo CDMX", "trabajar en Aurhora"],
    },
  },
];

export const vacantesActivas = () => VACANTES.filter((v) => v.activa);
export const vacanteById = (id: string) => vacantesActivas().find((v) => v.id === id);

/** Id de vista (router) de una vacante: "trabajo-{id}". */
export const vacanteViewId = (v: Vacante) => `trabajo-${v.id}`;
export const vacanteByView = (view: string) => vacantesActivas().find((v) => vacanteViewId(v) === view);
