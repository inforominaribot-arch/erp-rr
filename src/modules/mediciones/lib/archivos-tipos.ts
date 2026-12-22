// Archivos de una abertura medida (video, foto o audio): tipos y ayudas que se usan en el navegador,
// en la tablet y en la app RR Equipo. La parte del servidor está en archivos-servidor.ts.

export type TipoArchivoMedicion = "VIDEO" | "FOTO" | "AUDIO" | "OTRO"

export interface IArchivoMedicion {
  id: string
  itemMedicionId: string
  nombre: string
  tipo: TipoArchivoMedicion
  mime: string | null
  tamano: number
  /** Link para verlo (vence a las horas; se pide de nuevo al recargar) */
  url: string | null
  origen: string
  creadoEn: string
}

/** Límite del plan gratis de Supabase por archivo */
export const MAX_BYTES_ARCHIVO = 50 * 1024 * 1024

/** Lo que se puede elegir al agregar un archivo */
export const ACEPTA_ARCHIVOS = "video/*,image/*,audio/*"

export function tipoArchivo(mime: string | null | undefined, nombre: string): TipoArchivoMedicion {
  const m = (mime || "").toLowerCase()
  if (m.startsWith("video/")) return "VIDEO"
  if (m.startsWith("image/")) return "FOTO"
  if (m.startsWith("audio/")) return "AUDIO"
  const ext = nombre.toLowerCase().split(".").pop() || ""
  if (["mp4", "mov", "m4v", "webm", "3gp", "mkv"].includes(ext)) return "VIDEO"
  if (["jpg", "jpeg", "png", "webp", "heic", "heif", "gif"].includes(ext)) return "FOTO"
  if (["mp3", "m4a", "aac", "wav", "ogg", "opus", "amr"].includes(ext)) return "AUDIO"
  return "OTRO"
}

export function fmtTamano(bytes: number): string {
  if (!bytes) return ""
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`
}

export const textoLimiteArchivo = (bytes: number) =>
  `El archivo pesa ${fmtTamano(bytes)} y el máximo es 50 MB. Recortá el video o grabalo más corto.`

/**
 * Sube el archivo directo a Supabase con el link firmado que dio el servidor (así un video grande no pasa
 * por Vercel). Mismo formato que usa supabase-js. Avisa el progreso de 0 a 100.
 */
export function subirConLinkFirmado(
  urlFirmada: string,
  archivo: Blob,
  onProgreso?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", urlFirmada)
    xhr.setRequestHeader("x-upsert", "false")
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgreso) onProgreso(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else {
        let msg = `No se pudo subir el archivo (${xhr.status})`
        try {
          const r = JSON.parse(xhr.responseText)
          if (r?.message) msg += `: ${r.message}`
        } catch {}
        reject(new Error(msg))
      }
    }
    xhr.onerror = () => reject(new Error("Sin conexión: no se pudo subir el archivo"))
    const form = new FormData()
    form.append("cacheControl", "3600")
    form.append("", archivo)
    xhr.send(form)
  })
}
