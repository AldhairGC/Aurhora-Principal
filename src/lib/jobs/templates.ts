import { EXPERIENCIA, NIVELES_EXCEL, SI_NO, type Postulacion } from "./schema";
import type { Vacante } from "@/content/vacantes";

/*
  Plantillas de los dos correos. Todo texto que viene del candidato pasa por esc() antes de entrar
  al HTML; la versión de texto plano no necesita escape. Estilos en línea y tablas: los clientes de
  correo ignoran casi todo lo demás.
*/

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const etiqueta = (lista: readonly { value: string; label: string }[], valor: string) => lista.find((o) => o.value === valor)?.label ?? valor;

export type Adjunto = { filename: string; bytes: number };

const tamaño = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);

const filas = (p: Postulacion, adjunto: Adjunto): [string, string][] => [
  ["Nombre", p.nombre],
  ["Correo", p.correo],
  ["Teléfono o WhatsApp", p.telefono],
  ["Alcaldía o municipio", p.zona],
  ["Nivel de Excel", etiqueta(NIVELES_EXCEL, p.excel)],
  ["Experiencia administrativa", etiqueta(EXPERIENCIA, p.experiencia)],
  ["Sábados presencial 9:00 a 14:00 (Roma/Polanco)", etiqueta(SI_NO, p.sabados)],
  ["De acuerdo con los honorarios", etiqueta(SI_NO, p.honorarios)],
  ["LinkedIn", p.linkedin || "No indicó"],
  ["CV adjunto", `${adjunto.filename} (${tamaño(adjunto.bytes)})`],
];

export function asuntoNotificacion(v: Vacante, p: Postulacion) {
  return `Nueva postulación: ${v.titulo} — ${p.nombre}`;
}

export function notificacion(v: Vacante, p: Postulacion, adjunto: Adjunto, enviadaEl: Date) {
  const fecha = enviadaEl.toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "long", timeStyle: "short" });
  const f = filas(p, adjunto);

  const text = [
    `Nueva postulación: ${v.titulo}`,
    `Recibida el ${fecha} (hora de Ciudad de México)`,
    "",
    ...f.map(([k, val]) => `${k}: ${val}`),
    "",
    "Por qué le interesa crecer con Aurhora:",
    p.motivo,
    "",
    "Responde este correo para escribirle directo: el Reply-To es su correo.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f4f4f6;font-family:Arial,Helvetica,sans-serif;color:#09090b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e9;border-radius:12px;">
<tr><td style="padding:24px 28px 8px;">
<p style="margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#52525b;">Nueva postulación</p>
<h1 style="margin:8px 0 4px;font-size:22px;line-height:1.25;">${esc(v.titulo)}</h1>
<p style="margin:0;font-size:14px;color:#52525b;">Recibida el ${esc(fecha)} (hora de Ciudad de México)</p>
</td></tr>
<tr><td style="padding:16px 28px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px;">
${f
  .map(
    ([k, val]) =>
      `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid #e4e4e9;color:#52525b;vertical-align:top;width:42%;">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid #e4e4e9;vertical-align:top;">${esc(val)}</td></tr>`,
  )
  .join("\n")}
</table>
</td></tr>
<tr><td style="padding:4px 28px 24px;">
<p style="margin:0 0 8px;font-size:14px;color:#52525b;">Por qué le interesa crecer con Aurhora</p>
<div style="padding:14px 16px;background:#f4f4f6;border-radius:8px;font-size:15px;line-height:1.6;white-space:pre-wrap;">${esc(p.motivo)}</div>
<p style="margin:16px 0 0;font-size:13px;color:#52525b;">Responde este correo para escribirle directo: el Reply-To es su correo.</p>
</td></tr>
</table>
</body></html>`;

  return { text, html };
}

export const ASUNTO_ACUSE = "Recibimos tu postulación en Aurhora Agency";

export function acuse(v: Vacante, p: Postulacion, contacto: string) {
  const primerNombre = p.nombre.split(" ")[0];
  const parrafos = [
    `Hola, ${primerNombre}.`,
    `Recibimos tu postulación para la vacante de ${v.titulo} en Aurhora Agency. Gracias por tomarte el tiempo de llenarla y de contarnos por qué te interesa crecer con nosotros.`,
    "Revisaremos tu CV y tus respuestas. Si tu perfil avanza, te escribimos por correo o WhatsApp. Este mensaje es solo la confirmación de que tu postulación llegó y no implica una oferta ni una contratación.",
    `Si necesitas corregir algún dato, responde este correo o escríbenos a ${contacto}.`,
  ];
  const cierre = "Equipo de Aurhora Agency";

  const text = [...parrafos, cierre].join("\n\n");

  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f4f4f6;font-family:Arial,Helvetica,sans-serif;color:#09090b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e9;border-radius:12px;">
<tr><td style="padding:28px;">
<p style="margin:0 0 20px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#52525b;">Aurhora Agency</p>
${parrafos.map((t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;">${esc(t)}</p>`).join("\n")}
<p style="margin:24px 0 0;font-size:16px;line-height:1.6;">${esc(cierre)}</p>
</td></tr>
</table>
</body></html>`;

  return { text, html };
}
