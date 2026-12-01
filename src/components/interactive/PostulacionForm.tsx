"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Check, FileText, Loader2, X } from "lucide-react";
import { Link } from "@/lib/router";
import { track } from "@/lib/analytics";
import { SITE } from "@/content/site";
import { cn } from "@/lib/utils";
import {
  CV_ACCEPT,
  CV_MAX_LABEL,
  EXPERIENCIA,
  MOTIVO_MAX,
  NIVELES_EXCEL,
  ORDEN_CAMPOS,
  SI_NO,
  erroresDe,
  postulacionSchema,
  validarCv,
  type CampoPostulacion,
  type ErroresPostulacion,
} from "@/lib/jobs/schema";

/*
  Formulario de postulación. Valida con el mismo esquema zod que el servidor, muestra el error junto
  a cada campo, manda el foco al primero con error y anuncia los estados en una región aria-live.
  No se usan librerías de formularios: son pocos campos y así el control del foco es explícito.
*/

type Valores = {
  nombre: string;
  correo: string;
  telefono: string;
  zona: string;
  excel: string;
  experiencia: string;
  sabados: string;
  honorarios: string;
  motivo: string;
  linkedin: string;
  consentimiento: boolean;
};

const VACIO: Valores = { nombre: "", correo: "", telefono: "", zona: "", excel: "", experiencia: "", sabados: "", honorarios: "", motivo: "", linkedin: "", consentimiento: false };

type Estado = "reposo" | "enviando" | "enviada";

const inputCls =
  "h-12 w-full rounded-[12px] border border-line bg-bg px-3.5 text-[15px] outline-none transition placeholder:text-mute/70 focus:border-unit focus-visible:ring-2 focus-visible:ring-ring";
const invalidCls = "border-danger";

const idDe = (campo: string) => `p-${campo}`;

function Campo({ campo, label, ayuda, opcional, error, children }: { campo: string; label: string; ayuda?: string; opcional?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={idDe(campo)} className="mb-2 block text-[14px] font-medium">
        {label} {opcional && <span className="font-normal text-mute">· opcional</span>}
      </label>
      {children}
      {ayuda && !error && <p id={`${idDe(campo)}-ayuda`} className="mt-1.5 text-[13px] text-mute">{ayuda}</p>}
      {error && <p id={`${idDe(campo)}-err`} className="mt-1.5 text-[13px] text-danger">{error}</p>}
    </div>
  );
}

function Opciones({ campo, legend, opciones, valor, error, onChange, compacto }: { campo: CampoPostulacion; legend: string; opciones: readonly { value: string; label: string }[]; valor: string; error?: string; onChange: (v: string) => void; compacto?: boolean }) {
  return (
    <fieldset aria-describedby={error ? `${idDe(campo)}-err` : undefined}>
      <legend className="mb-2 text-[14px] font-medium">{legend}</legend>
      <div className={cn("grid gap-2", compacto ? "grid-cols-2" : "sm:grid-cols-2")}>
        {opciones.map((o, i) => (
          <label key={o.value} className="cursor-pointer">
            <input
              id={i === 0 ? idDe(campo) : undefined}
              type="radio"
              name={campo}
              value={o.value}
              checked={valor === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex min-h-[48px] items-center gap-3 rounded-[12px] border px-4 py-2.5 text-[15px] transition",
                "peer-checked:border-unit peer-checked:bg-unit-soft peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                error ? "border-danger" : "border-line hover:border-line-strong",
              )}
            >
              <span aria-hidden="true" className={cn("grid h-4 w-4 shrink-0 place-items-center rounded-full border", valor === o.value ? "border-unit bg-unit" : "border-line-strong")}>
                {valor === o.value && <span className="h-1.5 w-1.5 rounded-full bg-unit-on" />}
              </span>
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${idDe(campo)}-err`} className="mt-1.5 text-[13px] text-danger">{error}</p>}
    </fieldset>
  );
}

export function PostulacionForm({ vacanteId, vacanteTitulo }: { vacanteId: string; vacanteTitulo: string }) {
  const [v, setV] = useState<Valores>(VACIO);
  const [errores, setErrores] = useState<ErroresPostulacion>({});
  const [cv, setCv] = useState<File | null>(null);
  const [estado, setEstado] = useState<Estado>("reposo");
  const [aviso, setAviso] = useState<{ tono: "info" | "error"; texto: string }>({ tono: "info", texto: "" });

  const formRef = useRef<HTMLFormElement>(null);
  const cvRef = useRef<HTMLInputElement>(null);
  const señueloRef = useRef<HTMLInputElement>(null);
  const confirmacionRef = useRef<HTMLHeadingElement>(null);
  const abiertoRef = useRef(0);
  const enviandoRef = useRef(false);

  useEffect(() => {
    abiertoRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (estado === "enviada") confirmacionRef.current?.focus();
  }, [estado]);

  function enfocar(errs: ErroresPostulacion) {
    const primero = ORDEN_CAMPOS.find((c) => errs[c]);
    if (!primero) return;
    const el = document.getElementById(idDe(primero));
    el?.focus({ preventScroll: false });
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function cambiar<K extends keyof Valores>(campo: K, valor: Valores[K]) {
    setV((prev) => ({ ...prev, [campo]: valor }));
    // El error se limpia al corregir; si sigue mal, vuelve a salir al salir del campo o al enviar.
    if (errores[campo as CampoPostulacion]) setErrores((e) => ({ ...e, [campo]: undefined }));
  }

  /** Valida un solo campo al salir de él, para avisar antes de enviar. */
  function alSalir(campo: CampoPostulacion) {
    const valor = v[campo as keyof Valores];
    if (!valor) return; // vacío: el aviso de "obligatorio" sale al enviar, no al pasar por el campo
    const r = postulacionSchema.shape[campo].safeParse(valor);
    setErrores((e) => ({ ...e, [campo]: r.success ? undefined : r.error.issues[0]?.message }));
  }

  function alElegirCv(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0] ?? null;
    const error = archivo ? validarCv(archivo) : null;
    if (error) {
      setCv(null);
      e.target.value = "";
      setErrores((x) => ({ ...x, cv: error }));
      return;
    }
    setCv(archivo);
    setErrores((x) => ({ ...x, cv: undefined }));
  }

  function quitarCv() {
    setCv(null);
    if (cvRef.current) cvRef.current.value = "";
    cvRef.current?.focus();
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviandoRef.current) return;

    const parsed = postulacionSchema.safeParse({ ...v, vacante: vacanteId });
    const errs: ErroresPostulacion = parsed.success ? {} : erroresDe(parsed.error);
    const errCv = validarCv(cv);
    if (errCv) errs.cv = errCv;

    if (Object.values(errs).some(Boolean)) {
      setErrores(errs);
      const n = Object.values(errs).filter(Boolean).length;
      setAviso({ tono: "error", texto: n === 1 ? "Hay 1 campo por corregir. Te llevamos a él." : `Hay ${n} campos por corregir. Te llevamos al primero.` });
      enfocar(errs);
      return;
    }

    enviandoRef.current = true;
    setErrores({});
    setEstado("enviando");
    setAviso({ tono: "info", texto: "Enviando tu postulación…" });

    try {
      const fd = new FormData();
      fd.set("vacante", vacanteId);
      for (const [k, val] of Object.entries(v)) fd.set(k, typeof val === "boolean" ? String(val) : val);
      fd.set("cv", cv as File);
      fd.set("website", señueloRef.current?.value ?? "");
      fd.set("abierto", String(abiertoRef.current));

      const res = await fetch("/api/postular", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; errores?: ErroresPostulacion } | null;

      if (res.ok && data?.ok) {
        track("job_application", { vacante: vacanteId });
        setEstado("enviada");
        setAviso({ tono: "info", texto: "Recibimos tu postulación." });
        return;
      }
      if (data?.errores && Object.keys(data.errores).length) {
        setErrores(data.errores);
        setAviso({ tono: "error", texto: "El servidor encontró datos por corregir. Revisa los campos marcados." });
        enfocar(data.errores);
      } else {
        setAviso({ tono: "error", texto: data?.error ?? `No pudimos enviar tu postulación. Intenta de nuevo o escríbenos a ${SITE.email}.` });
      }
    } catch {
      setAviso({ tono: "error", texto: `No pudimos conectar. Revisa tu conexión e intenta de nuevo, o escríbenos a ${SITE.email}.` });
    } finally {
      enviandoRef.current = false;
      setEstado((s) => (s === "enviada" ? s : "reposo"));
    }
  }

  if (estado === "enviada") {
    return (
      <div className="rounded-[24px] border border-line bg-raised p-8 md:p-10">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-unit-soft text-unit"><Check className="h-5 w-5" aria-hidden="true" /></span>
        <h3 ref={confirmacionRef} tabIndex={-1} className="mt-6 font-display text-[26px] font-semibold tracking-tight outline-none">Recibimos tu postulación.</h3>
        <p className="mt-3 max-w-[52ch] text-[17px] leading-relaxed text-mute">Si tu perfil avanza, te escribimos por correo o WhatsApp.</p>
        <p className="mt-6 text-[14px] text-mute">También te enviamos una confirmación a {v.correo}. Si no la ves, revisa tu carpeta de spam.</p>
        <div role="status" aria-live="polite" className="sr-only">Recibimos tu postulación.</div>
      </div>
    );
  }

  const enviando = estado === "enviando";
  const desc = (campo: string, ayuda?: boolean) => (errores[campo as CampoPostulacion] ? `${idDe(campo)}-err` : ayuda ? `${idDe(campo)}-ayuda` : undefined);
  const attrs = (campo: CampoPostulacion, ayuda?: boolean) => ({
    id: idDe(campo),
    "aria-invalid": errores[campo] ? (true as const) : undefined,
    "aria-describedby": desc(campo, ayuda),
    onBlur: () => alSalir(campo),
  });

  return (
    <form ref={formRef} onSubmit={enviar} noValidate aria-label={`Postulación: ${vacanteTitulo}`} className="relative min-w-0 rounded-[24px] border border-line bg-raised p-6 md:p-10">
      <div className="grid gap-5 md:grid-cols-2">
        <Campo campo="nombre" label="Nombre completo" error={errores.nombre}>
          <input {...attrs("nombre")} value={v.nombre} onChange={(e) => cambiar("nombre", e.target.value)} autoComplete="name" required aria-required="true" maxLength={120} className={cn(inputCls, errores.nombre && invalidCls)} />
        </Campo>
        <Campo campo="correo" label="Correo" error={errores.correo}>
          <input {...attrs("correo")} type="email" inputMode="email" value={v.correo} onChange={(e) => cambiar("correo", e.target.value)} autoComplete="email" required aria-required="true" maxLength={160} className={cn(inputCls, errores.correo && invalidCls)} />
        </Campo>
        <Campo campo="telefono" label="Teléfono o WhatsApp" error={errores.telefono}>
          <input {...attrs("telefono")} type="tel" inputMode="tel" value={v.telefono} onChange={(e) => cambiar("telefono", e.target.value)} autoComplete="tel" required aria-required="true" maxLength={30} className={cn(inputCls, errores.telefono && invalidCls)} />
        </Campo>
        <Campo campo="zona" label="Alcaldía o municipio donde vives" error={errores.zona}>
          <input {...attrs("zona")} value={v.zona} onChange={(e) => cambiar("zona", e.target.value)} autoComplete="address-level2" required aria-required="true" maxLength={100} className={cn(inputCls, errores.zona && invalidCls)} />
        </Campo>
      </div>

      <div className="mt-7 grid gap-7">
        <Opciones campo="excel" legend="Nivel de Excel" opciones={NIVELES_EXCEL} valor={v.excel} error={errores.excel} onChange={(x) => cambiar("excel", x)} />
        <Opciones campo="experiencia" legend="Años de experiencia administrativa" opciones={EXPERIENCIA} valor={v.experiencia} error={errores.experiencia} onChange={(x) => cambiar("experiencia", x)} />
        <Opciones campo="sabados" legend="¿Puedes trabajar presencial los sábados de 9:00 a 14:00 en Roma/Polanco?" opciones={SI_NO} valor={v.sabados} error={errores.sabados} onChange={(x) => cambiar("sabados", x)} compacto />
        <Opciones campo="honorarios" legend="¿Estás de acuerdo con el esquema de honorarios de $7,000 a $10,000 MXN según competencias?" opciones={SI_NO} valor={v.honorarios} error={errores.honorarios} onChange={(x) => cambiar("honorarios", x)} compacto />
      </div>

      <div className="mt-7 grid gap-5">
        <Campo campo="motivo" label="¿Por qué te interesa crecer con Aurhora?" error={errores.motivo}>
          <textarea
            {...attrs("motivo", false)}
            aria-describedby={[desc("motivo"), "p-motivo-cuenta"].filter(Boolean).join(" ")}
            rows={5}
            value={v.motivo}
            onChange={(e) => cambiar("motivo", e.target.value)}
            required
            aria-required="true"
            maxLength={MOTIVO_MAX}
            className={cn(inputCls, "h-auto py-3", errores.motivo && invalidCls)}
          />
          <p id="p-motivo-cuenta" className="mt-1.5 text-right text-[12.5px] tabular text-mute">{v.motivo.length}/{MOTIVO_MAX}</p>
        </Campo>

        <Campo campo="linkedin" label="LinkedIn" opcional error={errores.linkedin} ayuda="Por ejemplo, linkedin.com/in/tu-nombre">
          <input {...attrs("linkedin", true)} type="url" inputMode="url" value={v.linkedin} onChange={(e) => cambiar("linkedin", e.target.value)} autoComplete="url" maxLength={300} className={cn(inputCls, errores.linkedin && invalidCls)} />
        </Campo>

        <div>
          <label htmlFor={idDe("cv")} className="mb-2 block text-[14px] font-medium">CV adjunto</label>
          <input
            ref={cvRef}
            id={idDe("cv")}
            type="file"
            accept={CV_ACCEPT}
            onChange={alElegirCv}
            required
            aria-required="true"
            aria-invalid={errores.cv ? true : undefined}
            aria-describedby={[errores.cv ? `${idDe("cv")}-err` : "", `${idDe("cv")}-ayuda`].filter(Boolean).join(" ")}
            className={cn("block w-full cursor-pointer rounded-[12px] border border-dashed bg-bg p-3 text-[14px] text-mute transition file:mr-4 file:cursor-pointer file:rounded-[8px] file:border-0 file:bg-ink file:px-4 file:py-2 file:text-[14px] file:font-medium file:text-bg hover:border-line-strong focus-visible:ring-2 focus-visible:ring-ring", errores.cv ? "border-danger" : "border-line-strong/60")}
          />
          <p id={`${idDe("cv")}-ayuda`} className="mt-1.5 text-[13px] text-mute">PDF, DOC o DOCX. Máximo {CV_MAX_LABEL}.</p>
          {cv && (
            <p className="mt-2 flex items-center gap-2 text-[14px]">
              <FileText className="h-4 w-4 shrink-0 text-unit" aria-hidden="true" />
              <span className="min-w-0 truncate">{cv.name}</span>
              <span className="tabular shrink-0 text-mute">{(cv.size / 1024 < 1024 ? `${Math.max(1, Math.round(cv.size / 1024))} KB` : `${(cv.size / 1048576).toFixed(1)} MB`)}</span>
              <button type="button" onClick={quitarCv} className="ml-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-mute hover:bg-sunken hover:text-ink" aria-label="Quitar el archivo">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </p>
          )}
          {errores.cv && <p id={`${idDe("cv")}-err`} className="mt-1.5 text-[13px] text-danger">{errores.cv}</p>}
        </div>

        <div>
          <div className="flex items-start gap-3">
            <input
              {...attrs("consentimiento")}
              type="checkbox"
              checked={v.consentimiento}
              onChange={(e) => cambiar("consentimiento", e.target.checked)}
              required
              aria-required="true"
              className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[rgb(var(--unit))] focus-visible:ring-2 focus-visible:ring-ring"
            />
            <label htmlFor={idDe("consentimiento")} className="cursor-pointer text-[14.5px] leading-relaxed text-ink-soft">
              Acepto que Aurhora trate mis datos y mi CV para evaluar mi postulación, conforme al{" "}
              <Link to="privacidad" section="candidatos" target="_blank" rel="noopener" className="text-unit underline underline-offset-4">aviso de privacidad</Link>.
            </label>
          </div>
          {errores.consentimiento && <p id={`${idDe("consentimiento")}-err`} className="mt-1.5 pl-8 text-[13px] text-danger">{errores.consentimiento}</p>}
        </div>
      </div>

      {/* Campo señuelo: invisible para personas y lectores de pantalla; los bots lo llenan. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          No llenes este campo
          <input ref={señueloRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] bg-ink px-6 text-[15px] font-medium text-bg transition hover:bg-ink-soft disabled:cursor-not-allowed disabled:opacity-70"
        >
          {enviando && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {enviando ? "Enviando…" : "Enviar postulación"}
        </button>
        <div role="status" aria-live="polite" aria-atomic="true" className={cn("min-h-[1.5rem] text-[14px]", aviso.tono === "error" ? "text-danger" : "text-mute")}>
          {aviso.texto}
        </div>
      </div>
    </form>
  );
}
