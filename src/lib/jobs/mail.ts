import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

/*
  Envío de correo desde el servidor. Todo pasa por la interfaz MailTransport, así que cambiar de
  proveedor (Brevo, SMTP de Google Workspace…) es escribir otra clase de ~20 líneas, sin tocar el
  endpoint ni las plantillas.

  Transportes:
  - resend:    API REST de Resend con fetch (sin dependencias). Necesita RESEND_API_KEY y un remitente
               de un dominio verificado en Resend (JOBS_MAIL_FROM).
  - simulated: NO envía nada. Guarda el correo (sin los bytes del adjunto, solo nombre, tamaño y huella)
               como JSON en la carpeta temporal del sistema y lo imprime en consola. Solo fuera de producción.

  Selección: JOBS_MAIL_TRANSPORT=resend|simulated; si no se define, resend cuando hay RESEND_API_KEY y
  simulated en desarrollo. En producción sin proveedor configurado no hay transporte: el endpoint
  responde con error en lugar de aparentar que envió.
*/

export type MailAttachment = { filename: string; content: Buffer; contentType: string };

export type MailMessage = {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  attachments?: MailAttachment[];
};

export interface MailTransport {
  readonly name: string;
  send(message: MailMessage): Promise<void>;
}

class ResendTransport implements MailTransport {
  readonly name = "resend";
  constructor(private readonly apiKey: string) {}

  async send(m: MailMessage) {
    // RESEND_API_URL solo se respeta fuera de producción: permite probar la forma de la petición con un servidor local.
    const url = process.env.NODE_ENV !== "production" && process.env.RESEND_API_URL ? process.env.RESEND_API_URL : "https://api.resend.com/emails";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify({
        from: m.from,
        to: [m.to],
        ...(m.replyTo ? { reply_to: m.replyTo } : {}),
        subject: m.subject,
        html: m.html,
        text: m.text,
        ...(m.attachments?.length ? { attachments: m.attachments.map((a) => ({ filename: a.filename, content: a.content.toString("base64"), content_type: a.contentType })) } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      // El cuerpo del error de Resend no incluye datos del candidato; aun así se recorta.
      const detalle = (await res.text().catch(() => "")).slice(0, 300);
      throw new Error(`Resend respondió ${res.status}: ${detalle}`);
    }
  }
}

export const OUTBOX_DIR = path.join(tmpdir(), "aurhora-mail-outbox");

class SimulatedTransport implements MailTransport {
  readonly name = "simulated";

  async send(m: MailMessage) {
    const registro = {
      at: new Date().toISOString(),
      from: m.from,
      to: m.to,
      replyTo: m.replyTo ?? null,
      subject: m.subject,
      text: m.text,
      html: m.html,
      attachments: (m.attachments ?? []).map((a) => ({
        filename: a.filename,
        contentType: a.contentType,
        bytes: a.content.length,
        sha256: createHash("sha256").update(a.content).digest("hex"),
      })),
    };
    await mkdir(OUTBOX_DIR, { recursive: true });
    await writeFile(path.join(OUTBOX_DIR, `${Date.now()}-${randomUUID().slice(0, 8)}.json`), JSON.stringify(registro, null, 2), "utf8");
    console.info(`[correo simulado] a ${m.to} · ${m.subject} · adjuntos: ${registro.attachments.map((a) => `${a.filename} (${a.bytes} B)`).join(", ") || "ninguno"}`);
  }
}

export function getTransport(): MailTransport | null {
  const enProduccion = process.env.NODE_ENV === "production";
  const pedido = process.env.JOBS_MAIL_TRANSPORT?.trim().toLowerCase();
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (pedido === "simulated" || (!pedido && !apiKey && !enProduccion)) {
    if (enProduccion) {
      console.error("[correo] El transporte simulado no se permite en producción: no se envió nada.");
      return null;
    }
    return new SimulatedTransport();
  }
  if (apiKey && (!pedido || pedido === "resend")) return new ResendTransport(apiKey);
  return null;
}

/** Remitente configurado; sin él no se envía (Resend rechaza dominios sin verificar). */
export const mailFrom = () => process.env.JOBS_MAIL_FROM?.trim() || (process.env.NODE_ENV === "production" ? "" : "Aurhora Agency <empleo@localhost.test>");

/** Destino de la notificación de postulaciones. */
export const notifyTo = () => process.env.JOBS_NOTIFY_TO?.trim() || "aldhair@aurhora.agency";
