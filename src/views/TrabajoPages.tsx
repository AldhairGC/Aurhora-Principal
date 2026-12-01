"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, Clock, Laptop, MapPin, UserRound, Wallet } from "lucide-react";
import { AuroraCanvas } from "@/components/brand/AuroraCanvas";
import { PostulacionForm } from "@/components/interactive/PostulacionForm";
import { Breadcrumb, BtnLink, Eyebrow, ProcessSteps, Section, SectionHead } from "@/components/sections/primitives";
import { Link } from "@/lib/router";
import { SITE, UNITS } from "@/content/site";
import { CULTURA, vacanteViewId, vacantesActivas, type Vacante } from "@/content/vacantes";

/* ─────────── /trabajo ─────────── */

function Chip({ icon: Icon, children }: { icon: typeof Laptop; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2 rounded-full border border-line bg-bg px-3 py-1.5 text-[13.5px] text-ink-soft">
      <Icon className="h-3.5 w-3.5 shrink-0 text-unit" aria-hidden="true" />
      {children}
    </li>
  );
}

export function TrabajoPage() {
  const vacantes = vacantesActivas();
  return (
    <>
      <section className="gutter relative isolate overflow-hidden bg-night text-on-night">
        <AuroraCanvas paused className="-z-10 opacity-60" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-night via-night/80 to-transparent" />
        <div className="wrap pb-20 pt-16 md:pb-28 md:pt-24">
          <Breadcrumb night trail={[{ to: "grupo", label: "Inicio" }, { label: "Trabajo" }]} />
          <h1 className="display-xl mt-10 max-w-[14ch]">
            <span className="aurora-text-night">{CULTURA.titulo}</span>
          </h1>
          <p className="mt-8 max-w-[46ch] text-[21px] font-medium leading-snug md:text-[24px]">{CULTURA.parrafos[0]}</p>
          <div className="mt-8">
            <a href="#vacantes" className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] bg-on-night px-5 text-[15px] font-medium text-night transition hover:bg-white">
              Ver vacantes <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <Section className="py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Eyebrow>Cómo trabajamos</Eyebrow>
            <h2 className="display-md mt-4">Una empresa nueva que crece con su gente.</h2>
          </div>
          <div className="flex flex-col gap-5 text-[17px] leading-relaxed text-mute lg:col-span-6 lg:col-start-7">
            {CULTURA.parrafos.slice(1).map((p) => <p key={p}>{p}</p>)}
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Unidades de Aurhora">
              {UNITS.map((u) => (
                <li key={u.id}>
                  <Link to={u.id} data-unit={u.id} className="inline-flex items-center gap-2 rounded-full border border-line bg-raised px-3.5 py-2 text-[14px] font-medium text-ink transition hover:border-unit/50">
                    <u.icon className="h-4 w-4 text-unit" aria-hidden="true" />
                    {u.full}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="vacantes" className="border-t border-line bg-sunken py-20 md:py-28">
        <SectionHead eyebrow="Vacantes abiertas" title={vacantes.length === 1 ? "Hoy buscamos a una persona." : "Hoy buscamos a estas personas."} />
        {vacantes.length > 0 ? (
          <ul className="mt-12 grid gap-4 md:grid-cols-2">
            {vacantes.map((v) => <li key={v.id}><VacanteCard v={v} /></li>)}
          </ul>
        ) : (
          <div className="mt-12 rounded-[16px] border border-dashed border-line-strong/60 bg-raised p-8 md:p-10">
            <h3 className="font-display text-[22px] font-semibold tracking-tight">Por ahora no tenemos vacantes abiertas.</h3>
            <p className="mt-3 max-w-[56ch] text-[16px] leading-relaxed text-mute">
              Cuando abramos una, la publicaremos aquí. Si quieres presentarte, escríbenos a{" "}
              <a href={`mailto:${SITE.email}?subject=Quiero%20trabajar%20en%20Aurhora`} className="text-unit underline underline-offset-4">{SITE.email}</a>{" "}
              y cuéntanos qué sabes hacer.
            </p>
          </div>
        )}
      </Section>
    </>
  );
}

function VacanteCard({ v }: { v: Vacante }) {
  return (
    <article className="flex h-full flex-col rounded-[16px] border border-line bg-raised p-6 md:p-8">
      <p className="eyebrow text-mute">Vacante</p>
      <h3 className="display-sm mt-3">{v.titulo}</h3>
      <p className="mt-3 text-[15.5px] leading-relaxed text-mute">{v.tarjeta}</p>
      <ul className="mt-5 flex flex-wrap gap-2" aria-label="Datos de la vacante">
        <Chip icon={Laptop}>{v.modalidad}</Chip>
        <Chip icon={Wallet}>{v.esquema}</Chip>
      </ul>
      <div className="mt-auto pt-8">
        <BtnLink to={vacanteViewId(v)} variant="ink">Ver vacante y postularme</BtnLink>
      </div>
    </article>
  );
}

/* ─────────── /trabajo/{vacante} ─────────── */

function BarraPostular() {
  // Barra fija en móvil con el enlace al formulario; se oculta cuando el formulario ya está en pantalla.
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const destino = document.getElementById("postular");
    if (!destino || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting), { threshold: 0.05 });
    io.observe(destino);
    return () => io.disconnect();
  }, []);
  if (!visible) return null;
  return (
    <div className="fixed bottom-5 left-4 right-[88px] z-40 lg:hidden" style={{ bottom: "calc(20px + env(safe-area-inset-bottom, 0px))" }}>
      <a href="#postular" className="flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-bg shadow-[0_12px_32px_-8px_rgba(9,9,11,0.45)]">
        Postularme <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </a>
    </div>
  );
}

const ICONOS_DATO: Record<string, typeof Laptop> = { Modalidad: MapPin, Horario: Clock, Esquema: Wallet, "Equipo de trabajo": Laptop, "Reporta a": UserRound };

function ListaItems({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={className ?? "flex flex-col gap-2.5 pl-5 text-[16px] leading-relaxed text-ink-soft marker:text-unit list-disc"}>
      {items.map((i) => <li key={i} className="pl-1">{i}</li>)}
    </ul>
  );
}

export function VacantePage({ v }: { v: Vacante }) {
  return (
    <>
      <Section className="pb-12 pt-12 md:pb-16 md:pt-16">
        <Breadcrumb trail={[{ to: "grupo", label: "Inicio" }, { to: "trabajo", label: "Trabajo" }, { label: v.titulo }]} />
        <p className="eyebrow mt-10 text-mute">Vacante · Aurhora Agency</p>
        <h1 className="display-lg mt-4 max-w-[18ch]">{v.titulo}</h1>
        <p className="mt-6 max-w-[62ch] text-[18px] leading-relaxed text-mute">{v.resumen}</p>
        <ul className="mt-7 flex flex-wrap gap-2" aria-label="Datos principales">
          <Chip icon={Laptop}>{v.modalidad}</Chip>
          <Chip icon={Wallet}>{v.esquema}</Chip>
          <Chip icon={Clock}>45 horas semanales</Chip>
        </ul>
        <div className="mt-8">
          <BtnLink to={vacanteViewId(v)} section="postular" variant="ink">Postularme</BtnLink>
        </div>
      </Section>

      <Section className="border-t border-line pb-20 pt-14 md:pb-28 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-16 lg:col-span-8">
            <section aria-labelledby="resp">
              <h2 id="resp" className="display-sm">Qué harás</h2>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {v.responsabilidades.map((b) => (
                  <div key={b.title} className="rounded-[16px] border border-line bg-raised p-6">
                    <h3 className="font-display text-[19px] font-semibold tracking-tight">{b.title}</h3>
                    <ListaItems items={b.items} className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-mute marker:text-unit" />
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="req">
              <h2 id="req" className="display-sm">Lo que necesitas</h2>
              <ListaItems items={v.requisitos} className="mt-6 flex list-disc flex-col gap-2.5 pl-5 text-[16px] leading-relaxed text-ink-soft marker:text-unit" />
              <h3 className="mt-10 font-display text-[19px] font-semibold tracking-tight">Suma, pero no es indispensable</h3>
              <ListaItems items={v.deseable} className="mt-4 flex list-disc flex-col gap-2.5 pl-5 text-[16px] leading-relaxed text-ink-soft marker:text-unit" />
            </section>

            <section aria-labelledby="proc">
              <h2 id="proc" className="display-sm">Cómo es el proceso</h2>
              <div className="mt-6"><ProcessSteps steps={v.proceso} /></div>
            </section>
          </div>

          <aside className="lg:col-span-4" aria-label="Datos clave de la vacante">
            <div className="rounded-[16px] border border-line bg-raised p-6 lg:sticky lg:top-24">
              <p className="eyebrow text-mute">Datos clave</p>
              <dl className="mt-5 flex flex-col gap-5">
                {v.datos.map((d) => {
                  const Icon = ICONOS_DATO[d.label] ?? Laptop;
                  return (
                    <div key={d.label} className="flex gap-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-unit" aria-hidden="true" />
                      <div>
                        <dt className="text-[13px] text-mute">{d.label}</dt>
                        <dd className="mt-0.5 text-[15px] leading-snug text-ink">{d.value}</dd>
                      </div>
                    </div>
                  );
                })}
              </dl>
              <a href="#postular" className="mt-7 flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] bg-ink px-5 text-[15px] font-medium text-bg transition hover:bg-ink-soft">
                Postularme <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </Section>

      <Section id="postular" className="border-t border-line bg-sunken pb-28 pt-20 md:pb-32 md:pt-28">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Eyebrow>Postúlate</Eyebrow>
            <h2 className="display-md mt-4">Cuéntanos de ti.</h2>
            <p className="mt-5 max-w-[40ch] text-[16px] leading-relaxed text-mute">
              Llena el formulario y adjunta tu CV. Toma unos minutos. Si tu perfil avanza, te escribimos por correo o WhatsApp.
            </p>
            <p className="mt-4 max-w-[40ch] text-[14px] leading-relaxed text-mute">
              No te pedimos género, edad, estado civil ni fotografía.
            </p>
          </div>
          <div className="lg:col-span-8">
            <PostulacionForm vacanteId={v.id} vacanteTitulo={v.titulo} />
          </div>
        </div>
      </Section>

      <BarraPostular />
    </>
  );
}
