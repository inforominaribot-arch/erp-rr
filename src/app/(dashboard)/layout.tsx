import { DashboardShell } from "@/components/shared/layout/DashboardShell"
import { obtenerUsuarioActual } from "@/lib/auth"
import { AsistenteChat } from "@/modules/asistente/components/asistente-chat"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // El asistente de ayuda es solo para administración (en desarrollo sin sesión también se muestra)
  const usuario = await obtenerUsuarioActual()
  const conAsistente = usuario
    ? usuario.rol === "ADMIN_GENERAL" || usuario.rol === "ADMINISTRACION"
    : process.env.NODE_ENV === "development"

  return (
    <DashboardShell>
      {children}
      {conAsistente && <AsistenteChat />}
    </DashboardShell>
  )
}
