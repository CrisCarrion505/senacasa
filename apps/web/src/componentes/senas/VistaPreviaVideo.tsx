import { useEffect, useRef } from 'react'
import type { DuracionVideo } from '../../senas/validacion.ts'

interface PropsVistaPreviaVideo {
  video: File
  alLeerDuracion: (duracion: DuracionVideo) => void
}

/** Muestra el video elegido desde el equipo, sin subirlo, y avisa cuánto dura. */
export function VistaPreviaVideo({ video, alLeerDuracion }: PropsVistaPreviaVideo) {
  const reproductor = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const elemento = reproductor.current
    if (!elemento) return
    const url = URL.createObjectURL(video)
    elemento.src = url
    return () => {
      elemento.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [video])

  return (
    <video
      ref={reproductor}
      controls
      muted
      playsInline
      preload="metadata"
      aria-label="Vista previa del video"
      onLoadedMetadata={(evento) => {
        const segundos = evento.currentTarget.duration
        alLeerDuracion(Number.isFinite(segundos) ? Math.round(segundos * 1000) : 'ilegible')
      }}
      onError={() => alLeerDuracion('ilegible')}
      className="mt-3 max-h-56 w-full rounded-xl bg-slate-900"
    />
  )
}
