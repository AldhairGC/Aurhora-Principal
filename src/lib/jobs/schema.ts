import { z } from "zod";

/*
  Validación de la postulación. Este archivo lo usan el formulario (navegador) y el endpoint
  (servidor), así que las reglas y los mensajes son los mismos en los dos lados. No importa nada
  de Node ni de React.

  No se pide género, edad, estado civil, fotografía ni ningún dato que sirva para discriminar.
*/

export const NIVELES_EXCEL = [
  { value: "basico", label: "Básico" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
] as const;

export const EXPERIENCIA = [
  { value: "menos-1", label: "Menos de 1 año" },
  { value: "1-2", label: "De 1 a 2 años" },
  { value: "3-5", label: "De 3 a 5 años" },
  { value: "mas-5", label: "Más de 5 años" },
] as const;

export const SI_NO = [
  { value: "si", label: "Sí" },
  { value: "no", label: "No" },
] as const;

export const MOTIVO_MAX = 800;

/** Quita saltos de línea y caracteres de control: estos campos pueden ir en el asunto o en cabeceras del correo. */
const unaLinea = (s: string) => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();

const texto = (campo: string, min: number, max: number) =>
  z
    .string({ error: `Escribe ${campo}.` })
    .transform(unaLinea)
    .pipe(
      z
        .string()
        .min(1, `Escribe ${campo}.`)
        .min(min, `Escribe ${campo} (mínimo ${min} caracteres).`)
        .max(max, `Usa máximo ${max} caracteres.`),
    );

const opcion = <T extends readonly { value: string }[]>(opciones: T, mensaje: string) =>
  z.enum(opciones.map((o) => o.value) as [T[number]["value"], ...T[number]["value"][]], { error: mensaje });

/** LinkedIn es opcional. Acepta "linkedin.com/in/tu-nombre" sin https y lo normaliza. */
const linkedin = z
  .string()
  .transform(unaLinea)
  .transform((s, ctx) => {
    if (!s) return "";
    const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    try {
      const u = new URL(url);
      const host = u.hostname.toLowerCase();
      if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) throw new Error("host");
      return u.toString();
    } catch {
      ctx.addIssue({ code: "custom", message: "Escribe un enlace de LinkedIn válido, por ejemplo linkedin.com/in/tu-nombre." });
      return z.NEVER;
    }
  })
  .pipe(z.string().max(300, "El enlace es demasiado largo."));

export const postulacionSchema = z.object({
  vacante: z.string().min(1).max(80),
  nombre: texto("tu nombre completo", 3, 120).refine((s) => s.includes(" "), "Escribe tu nombre y tus apellidos."),
  correo: z
    .string({ error: "Escribe tu correo." })
    .transform((s) => unaLinea(s).toLowerCase())
    .pipe(z.string().min(1, "Escribe tu correo.").max(160, "El correo es demasiado largo.").pipe(z.email("Revisa tu correo: parece que le falta algo."))),
  telefono: z
    .string({ error: "Escribe tu teléfono o WhatsApp." })
    .transform(unaLinea)
    .pipe(
      z
        .string()
        .min(1, "Escribe tu teléfono o WhatsApp.")
        .max(30, "Usa máximo 30 caracteres.")
        .regex(/^[+\d\s().-]+$/, "Usa solo números, espacios y los signos + ( ) -.")
        .refine((s) => {
          const digitos = s.replace(/\D/g, "").length;
          return digitos >= 10 && digitos <= 15;
        }, "Escribe tu número a 10 dígitos, con lada."),
    ),
  zona: texto("tu alcaldía o municipio", 2, 100),
  excel: opcion(NIVELES_EXCEL, "Elige tu nivel de Excel."),
  experiencia: opcion(EXPERIENCIA, "Elige tus años de experiencia administrativa."),
  sabados: opcion(SI_NO, "Responde si puedes trabajar los sábados."),
  honorarios: opcion(SI_NO, "Responde si estás de acuerdo con el esquema de honorarios."),
  motivo: z
    .string({ error: "Cuéntanos por qué te interesa." })
    .transform((s) => s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim())
    .pipe(z.string().min(1, "Cuéntanos por qué te interesa.").min(20, "Cuéntanos un poco más (mínimo 20 caracteres).").max(MOTIVO_MAX, `Usa máximo ${MOTIVO_MAX} caracteres.`)),
  linkedin,
  consentimiento: z.literal(true, { error: "Necesitamos tu consentimiento para revisar tu postulación." }),
});

export type Postulacion = z.infer<typeof postulacionSchema>;
export type CampoPostulacion = keyof Postulacion;
export type ErroresPostulacion = Partial<Record<CampoPostulacion | "cv", string>>;

/** Orden de los campos en el formulario: sirve para enviar el foco al primer error. */
export const ORDEN_CAMPOS: (CampoPostulacion | "cv")[] = ["nombre", "correo", "telefono", "zona", "excel", "experiencia", "sabados", "honorarios", "motivo", "linkedin", "cv", "consentimiento"];

/* ─────────── Currículum ─────────── */

export const CV_MAX_BYTES = 4 * 1024 * 1024;
export const CV_MAX_LABEL = "4 MB";

const CV_TIPOS: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
};

export const CV_ACCEPT = ".pdf,.doc,.docx";

export const extensionDe = (nombre: string) => {
  const i = nombre.lastIndexOf(".");
  return i < 0 ? "" : nombre.slice(i + 1).toLowerCase();
};

/**
 * Revisa extensión, tipo MIME y tamaño. Devuelve el mensaje de error o null si el archivo pasa.
 * Algunos navegadores no informan el tipo (cadena vacía u octet-stream): en ese caso decide la extensión,
 * y el servidor confirma además la firma real del archivo.
 */
export function validarCv(archivo: { name: string; type: string; size: number } | null | undefined): string | null {
  if (!archivo || archivo.size === 0) return "Adjunta tu CV en PDF, DOC o DOCX.";
  const ext = extensionDe(archivo.name);
  const permitidos = CV_TIPOS[ext];
  if (!permitidos) return "El CV debe ser un archivo PDF, DOC o DOCX.";
  const tipo = (archivo.type || "").toLowerCase();
  if (tipo && tipo !== "application/octet-stream" && !permitidos.includes(tipo)) return "El tipo de archivo no coincide con su extensión. Guarda tu CV como PDF, DOC o DOCX.";
  if (archivo.size > CV_MAX_BYTES) return `El archivo pesa más de ${CV_MAX_LABEL}. Comprímelo o guarda una versión más ligera.`;
  return null;
}

/** Firma de los primeros bytes: confirma que el contenido corresponde a la extensión declarada. */
export function firmaCoincide(ext: string, bytes: Uint8Array): boolean {
  const empieza = (...firma: number[]) => firma.every((b, i) => bytes[i] === b);
  if (ext === "pdf") return empieza(0x25, 0x50, 0x44, 0x46, 0x2d); // %PDF-
  if (ext === "doc") return empieza(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1); // OLE2
  if (ext === "docx") return empieza(0x50, 0x4b, 0x03, 0x04); // ZIP
  return false;
}

/** Nombre de archivo seguro para adjuntar: sin rutas ni caracteres raros, conserva la extensión. */
export function nombreSeguro(nombre: string, ext: string) {
  const base = nombre
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._ -]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/^[.-]+/, "")
    .slice(0, 60);
  return `${base || "cv"}.${ext}`;
}

/* ─────────── FormData ⇄ objeto ─────────── */

export const CAMPOS_TEXTO = ["vacante", "nombre", "correo", "telefono", "zona", "excel", "experiencia", "sabados", "honorarios", "motivo", "linkedin"] as const;

/** Convierte lo que llega (FormData del navegador o del servidor) al objeto que valida el esquema. */
export function desdeFormData(fd: FormData) {
  const obj: Record<string, unknown> = {};
  for (const k of CAMPOS_TEXTO) {
    const v = fd.get(k);
    obj[k] = typeof v === "string" ? v : "";
  }
  const c = fd.get("consentimiento");
  obj.consentimiento = c === "true" || c === "on";
  return obj;
}

/** Aplana los errores de zod a un mensaje por campo (el primero de cada uno). */
export function erroresDe(error: z.ZodError): ErroresPostulacion {
  const out: ErroresPostulacion = {};
  for (const issue of error.issues) {
    const campo = issue.path[0] as CampoPostulacion | undefined;
    if (campo && !out[campo]) out[campo] = issue.message;
  }
  return out;
}
