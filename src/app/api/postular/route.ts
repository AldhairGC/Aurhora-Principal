import { NextResponse } from "next/server";
import { SITE } from "@/content/site";
import { vacanteById } from "@/content/vacantes";
import { CV_MAX_BYTES, desdeFormData, erroresDe, extensionDe, firmaCoincide, nombreSeguro, postulacionSchema, validarCv, type ErroresPostulacion } from "@/lib/jobs/schema";
import { getTransport, mailFrom, notifyTo } from "@/lib/jobs/mail";
import { ipDe, LIMITE_CORREO, LIMITE_IP, permitir } from "@/lib/jobs/ratelimit";
import { acuse, asuntoNotificacion, ASUNTO_ACUSE, notificacion } from "@/lib/jobs/templates";

/*
  POST /api/postular — recibe la postulación (multipart/form-data), la valida con el mismo esquema
  que el formulario y envía dos correos: la notificación con el CV adjunto y el acuse al candidato.

  El CV nunca se escribe en disco ni en el repo: vive en memoria lo que dura la petición y sale
  como adjunto del correo.
*/

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tiempo mínimo, en ms, entre que se muestra el formulario y se envía. Una persona real tarda mucho más. */
const MIN_MS_DE_LLENADO = 3000;
/** Cuerpo máximo aceptado: el CV (4 MB) más los campos de texto. Vercel corta en 4.5 MB. */
const MAX_CUERPO = CV_MAX_BYTES + 200 * 1024;

type Respuesta = { ok: true } | { ok: false; error?: string; errores?: ErroresPostulacion };

const responder = (cuerpo: Respuesta, status = 200) => NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  // Solo desde nuestro propio sitio.
  const origen = req.headers.get("origin");
  if (origen) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let mismoSitio = false;
    try {
      mismoSitio = new URL(origen).host === host;
    } catch {
      /* origen inválido */
    }
    if (!mismoSitio) return responder({ ok: false, error: "Solicitud no permitida." }, 403);
  }

  if (!req.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return responder({ ok: false, error: "Formato de envío no válido." }, 415);
  }
  const largo = Number(req.headers.get("content-length") ?? 0);
  if (largo > MAX_CUERPO) {
    return responder({ ok: false, errores: { cv: "El archivo pesa más de 4 MB. Comprímelo o guarda una versión más ligera." } }, 413);
  }

  const ip = ipDe(req.headers);
  if (!permitir(`ip:${ip}`, LIMITE_IP)) {
    return responder({ ok: false, error: `Recibimos varios envíos desde tu conexión. Intenta más tarde o escríbenos a ${SITE.email}.` }, 429);
  }

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return responder({ ok: false, error: "No pudimos leer el envío. Intenta de nuevo." }, 400);
  }

  // Antispam: campo señuelo y tiempo mínimo. A los bots se les responde "ok" sin enviar nada.
  const señuelo = fd.get("website");
  const abierto = Number(fd.get("abierto") ?? 0);
  if ((typeof señuelo === "string" && señuelo.trim() !== "") || !abierto || Date.now() - abierto < MIN_MS_DE_LLENADO) {
    return responder({ ok: true });
  }

  const parsed = postulacionSchema.safeParse(desdeFormData(fd));
  const errores: ErroresPostulacion = parsed.success ? {} : erroresDe(parsed.error);

  const archivo = fd.get("cv");
  const cv = archivo instanceof File ? archivo : null;
  const errorCv = validarCv(cv);
  if (errorCv) errores.cv = errorCv;

  const vacante = parsed.success ? vacanteById(parsed.data.vacante) : undefined;
  if (parsed.success && !vacante) {
    return responder({ ok: false, error: "Esta vacante ya no está abierta." }, 404);
  }
  if (!parsed.success || errorCv || !cv || !vacante) {
    return responder({ ok: false, errores }, 422);
  }

  const datos = parsed.data;
  const ext = extensionDe(cv.name);
  const bytes = Buffer.from(await cv.arrayBuffer());
  if (!firmaCoincide(ext, bytes)) {
    return responder({ ok: false, errores: { cv: "El archivo no parece ser un PDF, DOC o DOCX válido. Revísalo y vuelve a adjuntarlo." } }, 422);
  }

  if (!permitir(`correo:${datos.correo}`, LIMITE_CORREO)) {
    return responder({ ok: false, error: `Ya recibimos postulaciones con este correo hoy. Si necesitas corregir algo, escríbenos a ${SITE.email}.` }, 429);
  }

  const transporte = getTransport();
  const from = mailFrom();
  if (!transporte || !from) {
    console.error("[postular] Correo sin configurar: define RESEND_API_KEY y JOBS_MAIL_FROM (ver .env.example).");
    return responder({ ok: false, error: `No pudimos recibir tu postulación en este momento. Escríbenos a ${SITE.email} con tu CV y la respondemos desde ahí.` }, 503);
  }

  const adjunto = { filename: nombreSeguro(cv.name, ext), content: bytes, contentType: cv.type && cv.type !== "application/octet-stream" ? cv.type : "application/octet-stream" };
  const recibida = new Date();
  const aviso = notificacion(vacante, datos, { filename: adjunto.filename, bytes: bytes.length }, recibida);

  try {
    await transporte.send({
      from,
      to: notifyTo(),
      replyTo: datos.correo,
      subject: asuntoNotificacion(vacante, datos),
      html: aviso.html,
      text: aviso.text,
      attachments: [adjunto],
    });
  } catch (e) {
    console.error(`[postular] Falló el envío de la notificación (${transporte.name}):`, e instanceof Error ? e.message : "error desconocido");
    return responder({ ok: false, error: `No pudimos enviar tu postulación. Intenta de nuevo en unos minutos o escríbenos a ${SITE.email}.` }, 502);
  }

  // El acuse es cortesía: si falla, la postulación ya llegó y no se le pide nada al candidato.
  try {
    const confirmacion = acuse(vacante, datos, SITE.email);
    await transporte.send({ from, to: datos.correo, replyTo: SITE.email, subject: ASUNTO_ACUSE, html: confirmacion.html, text: confirmacion.text });
  } catch (e) {
    console.error(`[postular] Falló el acuse al candidato (${transporte.name}):`, e instanceof Error ? e.message : "error desconocido");
  }

  return responder({ ok: true });
}
