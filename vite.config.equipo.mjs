// App del celular de Taller e Instalación ("RR Equipo"). Es otra app distinta de la de la tablet:
// su proyecto de Android está en app-equipo/ (no toca erp-rr/android).
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "path"
import fs from "fs"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** Lee una variable del .env del ERP (el .env.local tiene BOM al principio y Vite no lo lee bien) */
function variableErp(nombre) {
  for (const archivo of [".env.local", ".env"]) {
    const ruta = path.resolve(__dirname, archivo)
    if (!fs.existsSync(ruta)) continue
    const texto = fs.readFileSync(ruta, "utf8").replace(/^\uFEFF/, "")
    const linea = texto.split(/\r?\n/).find((l) => l.startsWith(`${nombre}=`))
    if (linea) return linea.slice(nombre.length + 1).trim().replace(/^["']|["']$/g, "")
  }
  return ""
}

export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, "src/mobile-equipo"),
  base: "./",
  // Solo las dos claves públicas de Supabase del ERP (las mismas que usa el navegador)
  envDir: __dirname,
  envPrefix: ["VITE_"],
  define: {
    "import.meta.env.NEXT_PUBLIC_SUPABASE_URL": JSON.stringify(variableErp("NEXT_PUBLIC_SUPABASE_URL")),
    "import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": JSON.stringify(variableErp("NEXT_PUBLIC_SUPABASE_ANON_KEY")),
  },
  build: {
    outDir: path.resolve(__dirname, "app-equipo/www"),
    emptyOutDir: true,
  },
  server: { port: 5175 },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
})
