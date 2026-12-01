import "server-only";

/*
  Límite de envíos en memoria (ventana deslizante). Limitación honesta: en Vercel cada instancia
  serverless tiene su propia memoria, así que el límite frena ráfagas y bots simples pero no es
  absoluto. Para algo más estricto, agregar una regla de rate limiting en el Firewall de Vercel
  sobre POST /api/postular (no requiere código).
*/

type Ventana = { max: number; ms: number };

const golpes = new Map<string, number[]>();
let ultimaLimpieza = 0;

/** Registra un intento y dice si se permite. `clave` ya incluye el tipo ("ip:…", "correo:…"). */
export function permitir(clave: string, { max, ms }: Ventana, ahora = Date.now()): boolean {
  if (ahora - ultimaLimpieza > 60_000) {
    ultimaLimpieza = ahora;
    for (const [k, v] of golpes) if (v.every((t) => ahora - t > 3_600_000)) golpes.delete(k);
  }
  const recientes = (golpes.get(clave) ?? []).filter((t) => ahora - t < ms);
  if (recientes.length >= max) {
    golpes.set(clave, recientes);
    return false;
  }
  recientes.push(ahora);
  golpes.set(clave, recientes);
  return true;
}

/** Solo para pruebas locales. */
export const reiniciarLimites = () => golpes.clear();

export const LIMITE_IP: Ventana = { max: 5, ms: 60 * 60 * 1000 }; // 5 postulaciones por hora desde una IP
export const LIMITE_CORREO: Ventana = { max: 3, ms: 24 * 60 * 60 * 1000 }; // 3 por día con el mismo correo

export function ipDe(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  return (xff?.split(",")[0] ?? headers.get("x-real-ip") ?? "desconocida").trim().slice(0, 64);
}
