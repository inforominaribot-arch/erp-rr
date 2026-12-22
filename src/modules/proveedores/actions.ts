// Módulo: Proveedores & Compras
// Server Actions para mutaciones transaccionales con Prisma ORM

"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import type { ActionResponse } from "@/types"
import { tienePermisoModuloProveedores } from "./lib/auth"
import {
  proveedorSchema,
  productoProveedorSchema,
  ordenCompraSchema,
  cambioEstadoOrdenSchema,
  recepcionOrdenCompraSchema,
  type ProveedorInput,
  type ProductoProveedorInput,
  type OrdenCompraInput,
  type CambioEstadoOrdenInput,
  type RecepcionOrdenCompraInput,
} from "./schemas"
import { recalcularPresupuestosConLista } from "@/modules/presupuestos/lib/recalcular-con-lista"
import { actualizarItemListaPrecioSchema, type ActualizarItemListaPrecioInput } from "./schemas"
import type { IProveedor, IOrdenCompra, IProductoProveedor } from "./types"
import { sincronizarPlanillaProveedor, type IResultadoSyncPlanilla } from "./lib/sincronizar-planilla"
import { z } from "zod"
import { aplicarListaMedidaPdf, revisarListaMedidaPdf, type IRevisionListaMedida } from "./lib/tablas-medida-pdf"
import { aplicarListaRollerPdf, revisarListaRollerPdf } from "./lib/lista-roller-pdf"
import { formatearNumeroOC } from "./types"
import {
  confirmarListaSinCambios,
  subirListaProveedor,
  type IResultadoListaSubida,
} from "./lib/listas-telas/aplicar-lista"

// ─── 1. Crear Proveedor ───────────────────────────────────────────────────────

export async function crearProveedor(
  input: ProveedorInput
): Promise<ActionResponse<IProveedor>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const validado = proveedorSchema.parse(input)

    const nuevo = await prisma.proveedor.create({
      data: {
        nombre: validado.nombre,
        contacto: validado.contacto,
        telefono: validado.telefono,
        email: validado.email,
        direccion: validado.direccion,
        notas: validado.notas,
        activo: validado.activo,
        marcas: validado.marcas,
        diasEntrega: validado.diasEntrega ?? null,
        planillaPreciosUrl: validado.planillaPreciosUrl ?? null,
      },
    })

    revalidatePath("/proveedores")
    revalidatePath("/stock")

    return {
      success: true,
      data: {
        id: nuevo.id,
        nombre: nuevo.nombre,
        contacto: nuevo.contacto,
        telefono: nuevo.telefono,
        email: nuevo.email,
        direccion: nuevo.direccion,
        notas: nuevo.notas,
        activo: nuevo.activo,
        marcas: nuevo.marcas,
        diasEntrega: nuevo.diasEntrega,
        creadoEn: nuevo.creadoEn.toISOString(),
        actualizadoEn: nuevo.actualizadoEn.toISOString(),
      },
    }
  } catch (error: any) {
    console.error("Error al crear proveedor:", error)
    return {
      success: false,
      error: error.message || "Error al crear el proveedor.",
    }
  }
}

// ─── 2. Actualizar Proveedor ──────────────────────────────────────────────────

export async function actualizarProveedor(
  id: string,
  input: Partial<ProveedorInput>
): Promise<ActionResponse<IProveedor>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const proveedorActual = await prisma.proveedor.findUnique({
      where: { id },
    })

    if (!proveedorActual) {
      return { success: false, error: "El proveedor especificado no existe." }
    }

    const dataActualizar: any = {}
    if (input.nombre !== undefined) dataActualizar.nombre = input.nombre.trim()
    if (input.contacto !== undefined) dataActualizar.contacto = input.contacto
    if (input.telefono !== undefined) dataActualizar.telefono = input.telefono
    if (input.email !== undefined) dataActualizar.email = input.email
    if (input.direccion !== undefined) dataActualizar.direccion = input.direccion
    if (input.notas !== undefined) dataActualizar.notas = input.notas
    if (input.activo !== undefined) dataActualizar.activo = input.activo
    if (input.marcas !== undefined) {
      dataActualizar.marcas = input.marcas.filter((m) => ["HD", "RS", "MG", "PT"].includes(m))
    }
    if (input.planillaPreciosUrl !== undefined) {
      const url = proveedorSchema.shape.planillaPreciosUrl.safeParse(input.planillaPreciosUrl)
      if (!url.success) return { success: false, error: url.error.issues[0]?.message || "Link de planilla inválido." }
      dataActualizar.planillaPreciosUrl = url.data ?? null
    }
    if (input.diasEntrega !== undefined) {
      const d = input.diasEntrega
      if (d !== null && (!Number.isInteger(d) || d < 1 || d > 365)) {
        return { success: false, error: "Los días de entrega deben ser un número entre 1 y 365." }
      }
      dataActualizar.diasEntrega = d
    }

    const actualizado = await prisma.proveedor.update({
      where: { id },
      data: dataActualizar,
    })

    revalidatePath("/proveedores")
    revalidatePath(`/proveedores/${id}`)

    return {
      success: true,
      data: {
        id: actualizado.id,
        nombre: actualizado.nombre,
        contacto: actualizado.contacto,
        telefono: actualizado.telefono,
        email: actualizado.email,
        direccion: actualizado.direccion,
        notas: actualizado.notas,
        activo: actualizado.activo,
        marcas: actualizado.marcas,
        diasEntrega: actualizado.diasEntrega,
        planillaPreciosUrl: actualizado.planillaPreciosUrl,
        creadoEn: actualizado.creadoEn.toISOString(),
        actualizadoEn: actualizado.actualizadoEn.toISOString(),
      },
    }
  } catch (error: any) {
    console.error(`Error al actualizar proveedor ${id}:`, error)
    return {
      success: false,
      error: error.message || "Error al actualizar los datos del proveedor.",
    }
  }
}

// ─── 3. Eliminar Proveedor ────────────────────────────────────────────────────

export async function eliminarProveedor(
  id: string
): Promise<ActionResponse<{ borradoFisico: boolean }>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const ordenesCount = await prisma.ordenCompra.count({
      where: { proveedorId: id },
    })

    const productosCount = await prisma.productoProveedor.count({
      where: { proveedorId: id },
    })

    // Si tiene historial de compras o insumos provistos vinculados, borrado lógico
    if (ordenesCount > 0 || productosCount > 0) {
      await prisma.proveedor.update({
        where: { id },
        data: { activo: false },
      })
      revalidatePath("/proveedores")
      return { success: true, data: { borradoFisico: false } }
    }

    // Si no tiene relaciones, borrado físico
    await prisma.proveedor.delete({
      where: { id },
    })

    revalidatePath("/proveedores")
    return { success: true, data: { borradoFisico: true } }
  } catch (error: any) {
    console.error(`Error al eliminar proveedor ${id}:`, error)
    return {
      success: false,
      error: error.message || "No se pudo eliminar el proveedor.",
    }
  }
}

// ─── 4. Vincular Insumo a Catálogo de Proveedor ────────────────────────────────

export async function vincularProductoProveedor(
  input: ProductoProveedorInput
): Promise<ActionResponse<IProductoProveedor>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const validado = productoProveedorSchema.parse(input)

    const resultado = await prisma.$transaction(async (tx) => {
      // Si se marca como principal, desmarcar otros proveedores de este producto
      if (validado.esPrincipal) {
        await tx.productoProveedor.updateMany({
          where: {
            productoId: validado.productoId,
            NOT: { proveedorId: validado.proveedorId },
          },
          data: { esPrincipal: false },
        })
      }

      // Upsert en la tabla relacional
      const vinculo = await tx.productoProveedor.upsert({
        where: {
          productoId_proveedorId: {
            productoId: validado.productoId,
            proveedorId: validado.proveedorId,
          },
        },
        create: {
          productoId: validado.productoId,
          proveedorId: validado.proveedorId,
          codigoProveedor: validado.codigoProveedor,
          precioUltimo: validado.precioUltimo,
          esPrincipal: validado.esPrincipal,
        },
        update: {
          codigoProveedor: validado.codigoProveedor,
          precioUltimo: validado.precioUltimo,
          esPrincipal: validado.esPrincipal,
        },
        include: {
          producto: true,
          proveedor: true,
        },
      })

      // Si se pactó un precio y el producto no tenía precio de costo, actualizarlo
      if (validado.precioUltimo && validado.precioUltimo > 0) {
        await tx.producto.update({
          where: { id: validado.productoId },
          data: { precio: validado.precioUltimo },
        })
      }

      return vinculo
    })

    revalidatePath(`/proveedores/${validado.proveedorId}`)
    revalidatePath("/proveedores")
    revalidatePath("/stock")

    return {
      success: true,
      data: {
        id: resultado.id,
        productoId: resultado.productoId,
        proveedorId: resultado.proveedorId,
        codigoProveedor: resultado.codigoProveedor,
        precioUltimo: resultado.precioUltimo
          ? Number(resultado.precioUltimo)
          : null,
        esPrincipal: resultado.esPrincipal,
        producto: {
          id: resultado.producto.id,
          codigo: resultado.producto.codigo,
          nombre: resultado.producto.nombre,
          unidadMedida: resultado.producto.unidadMedida,
          stockActual: Number(resultado.producto.stockActual),
          stockMinimo: Number(resultado.producto.stockMinimo),
          precio: resultado.producto.precio
            ? Number(resultado.producto.precio)
            : null,
          imagen: resultado.producto.imagen,
          activo: resultado.producto.activo,
        },
      },
    }
  } catch (error: any) {
    console.error("Error al vincular producto con proveedor:", error)
    return {
      success: false,
      error: error.message || "Error al vincular el producto al proveedor.",
    }
  }
}

// ─── 5. Desvincular Insumo de Catálogo de Proveedor ────────────────────────────

export async function desvincularProductoProveedor(
  id: string
): Promise<ActionResponse<{ borrado: boolean }>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const vinculo = await prisma.productoProveedor.findUnique({
      where: { id },
    })

    if (!vinculo) {
      return { success: false, error: "Vínculo no encontrado." }
    }

    await prisma.productoProveedor.delete({
      where: { id },
    })

    revalidatePath(`/proveedores/${vinculo.proveedorId}`)
    revalidatePath("/proveedores")

    return { success: true, data: { borrado: true } }
  } catch (error: any) {
    console.error(`Error al desvincular producto proveedor ${id}:`, error)
    return {
      success: false,
      error: error.message || "Error al desvincular el producto del proveedor.",
    }
  }
}

// ─── 6. Crear Orden de Compra (Manual o Sugerida) ─────────────────────────────

export async function crearOrdenCompra(
  input: OrdenCompraInput
): Promise<ActionResponse<{ id: string; numero: number; numeroFormateado: string }>> {
  try {
    const auth = await tienePermisoModuloProveedores("emision_orden")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const validado = ordenCompraSchema.parse(input)

    // Validar existencia del proveedor
    const prov = await prisma.proveedor.findUnique({
      where: { id: validado.proveedorId },
    })

    if (!prov) {
      return { success: false, error: "El proveedor seleccionado no existe." }
    }

    const resultado = await prisma.$transaction(async (tx) => {
      // Calcular monto total sumando subtotales
      let totalOrden = 0

      for (const it of validado.items) {
        if (it.precioUnitario && it.precioUnitario > 0) {
          totalOrden += it.cantidadPedida * it.precioUnitario
        }
      }

      // Crear orden de compra
      const nuevaOC = await tx.ordenCompra.create({
        data: {
          proveedorId: validado.proveedorId,
          estado: "PENDIENTE",
          notas: validado.notas,
          total: totalOrden > 0 ? totalOrden : null,
          items: {
            create: validado.items.map((it) => ({
              productoId: it.productoId,
              cantidadPedida: it.cantidadPedida,
              cantidadRecibida: 0,
              precioUnitario: it.precioUnitario || null,
            })),
          },
        },
      })

      return nuevaOC
    })

    revalidatePath("/proveedores")
    revalidatePath("/proveedores/ordenes")
    revalidatePath(`/proveedores/${validado.proveedorId}`)

    return {
      success: true,
      data: {
        id: resultado.id,
        numero: resultado.numero,
        numeroFormateado: formatearNumeroOC(resultado.numero),
      },
    }
  } catch (error: any) {
    console.error("Error al crear orden de compra:", error)
    return {
      success: false,
      error: error.message || "Error al emitir la orden de compra.",
    }
  }
}

// ─── 7. Cambiar Estado de Orden de Compra ─────────────────────────────────────

export async function cambiarEstadoOrdenCompra(
  input: CambioEstadoOrdenInput
): Promise<ActionResponse<{ id: string; nuevoEstado: string }>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const validado = cambioEstadoOrdenSchema.parse(input)

    const oc = await prisma.ordenCompra.findUnique({
      where: { id: validado.ordenCompraId },
    })

    if (!oc) {
      return { success: false, error: "Orden de compra no encontrada." }
    }

    const actualizado = await prisma.ordenCompra.update({
      where: { id: validado.ordenCompraId },
      data: { estado: validado.nuevoEstado },
    })

    revalidatePath("/proveedores/ordenes")
    revalidatePath(`/proveedores/ordenes/${validado.ordenCompraId}`)
    revalidatePath(`/proveedores/${oc.proveedorId}`)

    return {
      success: true,
      data: { id: actualizado.id, nuevoEstado: actualizado.estado },
    }
  } catch (error: any) {
    console.error("Error al cambiar estado de orden de compra:", error)
    return {
      success: false,
      error: error.message || "Error al actualizar el estado de la orden.",
    }
  }
}

// ─── 8. Registrar Recepción de Mercadería (Conexión Automática con Stock) ──────

export async function registrarRecepcionMercaderia(
  input: RecepcionOrdenCompraInput
): Promise<
  ActionResponse<{
    ordenCompraId: string
    nuevoEstado: string
    movimientosGenerados: number
  }>
> {
  try {
    const auth = await tienePermisoModuloProveedores("recepcion")
    if (!auth.permitido) {
      return { success: false, error: auth.error || "No autorizado" }
    }

    const validado = recepcionOrdenCompraSchema.parse(input)

    const resultado = await prisma.$transaction(async (tx) => {
      // 1. Obtener la orden de compra con sus ítems y datos del proveedor
      const oc = await tx.ordenCompra.findUnique({
        where: { id: validado.ordenCompraId },
        include: {
          proveedor: true,
          items: true,
        },
      })

      if (!oc) {
        throw new Error("La orden de compra no existe.")
      }

      if (oc.estado === "CANCELADA") {
        throw new Error("No se puede recibir mercadería de una orden cancelada.")
      }

      let movimientosGenerados = 0
      const itemsMap = new Map(oc.items.map((i) => [i.id, i]))

      // 2. Procesar ítems recibidos
      for (const recepcionItem of validado.items) {
        const itemActual = itemsMap.get(recepcionItem.itemId)
        if (!itemActual) continue

        const cantNueva = Number(recepcionItem.cantidadRecibidaAhora)
        if (cantNueva <= 0) continue

        const anteriorRecibido = Number(itemActual.cantidadRecibida)
        const acumuladoRecibido = anteriorRecibido + cantNueva

        // A) Actualizar ItemOrdenCompra
        await tx.itemOrdenCompra.update({
          where: { id: itemActual.id },
          data: {
            cantidadRecibida: acumuladoRecibido,
            ...(recepcionItem.costoUnitarioActualizado !== undefined &&
              recepcionItem.costoUnitarioActualizado !== null && {
                precioUnitario: recepcionItem.costoUnitarioActualizado,
              }),
          },
        })

        // B) Obtener producto actual para actualizar stock
        const prod = await tx.producto.findUnique({
          where: { id: itemActual.productoId },
        })

        if (!prod) {
          throw new Error(`Insumo no encontrado (ID: ${itemActual.productoId})`)
        }

        const stockAnterior = Number(prod.stockActual)
        const stockNuevo = stockAnterior + cantNueva

        // Actualizar stock del producto (y opcionalmente costo)
        await tx.producto.update({
          where: { id: prod.id },
          data: {
            stockActual: stockNuevo,
            ...(recepcionItem.costoUnitarioActualizado !== undefined &&
              recepcionItem.costoUnitarioActualizado !== null &&
              recepcionItem.costoUnitarioActualizado > 0 && {
                precio: recepcionItem.costoUnitarioActualizado,
              }),
          },
        })

        // C) Actualizar precio pactado en ProductoProveedor si aplica
        if (
          recepcionItem.costoUnitarioActualizado !== undefined &&
          recepcionItem.costoUnitarioActualizado !== null &&
          recepcionItem.costoUnitarioActualizado > 0
        ) {
          await tx.productoProveedor.updateMany({
            where: {
              productoId: prod.id,
              proveedorId: oc.proveedorId,
            },
            data: {
              precioUltimo: recepcionItem.costoUnitarioActualizado,
            },
          })
        }

        // D) Crear Movimiento de Stock tipo INGRESO
        const nroOcTxt = formatearNumeroOC(oc.numero)
        const remitoTxt = validado.numeroRemito
          ? ` (Remito: ${validado.numeroRemito})`
          : ""

        await tx.movimientoStock.create({
          data: {
            productoId: prod.id,
            tipo: "INGRESO",
            cantidad: cantNueva,
            stockAnterior,
            stockNuevo,
            motivo: `Recepción ${nroOcTxt} - ${oc.proveedor.nombre}${remitoTxt}`,
            referenciaTipo: "ORDEN_COMPRA",
            referenciaId: oc.id,
          },
        })

        movimientosGenerados++
      }

      // 3. Determinar nuevo estado de la orden de compra
      // Traemos todos los ítems actualizados
      const itemsActualizados = await tx.itemOrdenCompra.findMany({
        where: { ordenCompraId: oc.id },
      })

      let todosRecibidosAlCien = true
      let algunoRecibido = false

      for (const it of itemsActualizados) {
        const pedida = Number(it.cantidadPedida)
        const recibida = Number(it.cantidadRecibida)

        if (recibida > 0) algunoRecibido = true
        if (recibida < pedida) todosRecibidosAlCien = false
      }

      let nuevoEstado: "RECIBIDA_PARCIAL" | "RECIBIDA_TOTAL" = "RECIBIDA_PARCIAL"
      if (todosRecibidosAlCien && itemsActualizados.length > 0) {
        nuevoEstado = "RECIBIDA_TOTAL"
      } else if (!algunoRecibido) {
        nuevoEstado = oc.estado as any
      }

      // 4. Actualizar orden de compra
      await tx.ordenCompra.update({
        where: { id: oc.id },
        data: {
          estado: nuevoEstado,
          ...(validado.fotoRemito && { fotoRemito: validado.fotoRemito }),
          ...(validado.observaciones && {
            notas: oc.notas
              ? `${oc.notas}\n[Recepción]: ${validado.observaciones}`
              : `[Recepción]: ${validado.observaciones}`,
          }),
        },
      })

      return {
        ordenCompraId: oc.id,
        nuevoEstado,
        movimientosGenerados,
      }
    })

    revalidatePath("/proveedores/ordenes")
    revalidatePath(`/proveedores/ordenes/${validado.ordenCompraId}`)
    revalidatePath("/proveedores")
    revalidatePath("/stock")

    return {
      success: true,
      data: resultado,
    }
  } catch (error: any) {
    console.error("Error al registrar recepción de orden de compra:", error)
    return {
      success: false,
      error: error.message || "Error al procesar la recepción de mercadería.",
    }
  }
}

// ─── Lista de precios: editar precio o "lo vendemos" de un ítem ──────────────

export async function actualizarItemListaPrecio(
  input: ActualizarItemListaPrecioInput
): Promise<
  ActionResponse<{ id: string; precio: number; vendemos: boolean; filasActualizadas: number; filasManuales: number }>
> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido || !auth.puedeAdministrar) {
      return { success: false, error: auth.error || "No tenés permisos para editar la lista de precios." }
    }

    const validacion = actualizarItemListaPrecioSchema.safeParse(input)
    if (!validacion.success) {
      return { success: false, error: validacion.error.issues.map((e) => e.message).join(", ") }
    }
    const { id, precio, vendemos } = validacion.data

    const existente = await prisma.listaPrecioItem.findUnique({ where: { id } })
    if (!existente) {
      return { success: false, error: "El ítem de la lista de precios no existe." }
    }

    const actualizado = await prisma.listaPrecioItem.update({
      where: { id },
      data: {
        ...(precio !== undefined ? { precio: Math.round(precio * 100) / 100 } : {}),
        ...(vendemos !== undefined ? { vendemos } : {}),
      },
    })

    revalidatePath(`/proveedores/${existente.proveedorId}`)

    // Si cambió el precio, se actualizan los presupuestos abiertos calculados con la lista
    let filasActualizadas = 0
    let filasManuales = 0
    if (Number(actualizado.precio) !== Number(existente.precio)) {
      try {
        const r = await recalcularPresupuestosConLista()
        filasActualizadas = r.filasActualizadas
        filasManuales = r.filasManuales
        if (r.presupuestos > 0) revalidatePath("/presupuestos")
      } catch (err) {
        console.error("Error al recalcular presupuestos con la lista:", err)
      }
    }

    return {
      success: true,
      data: {
        id,
        precio: Number(actualizado.precio),
        vendemos: actualizado.vendemos,
        filasActualizadas,
        filasManuales,
      },
    }
  } catch (error) {
    console.error("Error al actualizar ítem de lista de precios:", error)
    return { success: false, error: "No se pudo guardar el cambio en la lista de precios." }
  }
}



// ─── Planilla de precios de Google Sheets ─────────────────────────────────────

/** "Actualizar precios ahora": vuelve a copiar la planilla del proveedor. */
export async function sincronizarPlanillaPreciosAction(
  proveedorId: string
): Promise<ActionResponse<IResultadoSyncPlanilla>> {
  try {
    const auth = await tienePermisoModuloProveedores("lectura")
    if (!auth.permitido || !auth.puedeVerCostos) {
      return { success: false, error: auth.error || "No autorizado" }
    }
    const id = z.string().uuid().parse(proveedorId)
    const resultado = await sincronizarPlanillaProveedor(id)
    revalidatePath(`/proveedores/${id}`)
    return { success: true, data: resultado }
  } catch (error) {
    console.error(`Error al actualizar la planilla del proveedor ${proveedorId}:`, error)
    revalidatePath(`/proveedores/${proveedorId}`)
    return { success: false, error: error instanceof Error ? error.message : "No se pudo leer la planilla." }
  }
}

// ─── Listas de precios por archivo (telas de tradicionales y accesorios RS) ──

/** Sube el Excel / PDF de la lista del proveedor y la deja como vigente. */
export async function subirListaPreciosAction(
  formData: FormData
): Promise<ActionResponse<IResultadoListaSubida>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido || !auth.puedeAdministrar) {
      return { success: false, error: auth.error || "No tenés permisos para actualizar listas de precios." }
    }
    const proveedorId = z.string().uuid().parse(formData.get("proveedorId"))
    const archivo = formData.get("archivo")
    if (!(archivo instanceof File) || archivo.size === 0) {
      return { success: false, error: "Elegí el archivo de la lista (Excel o PDF)." }
    }
    if (archivo.size > 4 * 1024 * 1024) {
      return { success: false, error: "El archivo es demasiado grande (máximo 4 MB)." }
    }
    const datos = new Uint8Array(await archivo.arrayBuffer())
    const resultado = await subirListaProveedor(proveedorId, archivo.name, datos)
    revalidatePath(`/proveedores/${proveedorId}`)
    revalidatePath("/")
    return { success: true, data: resultado }
  } catch (error) {
    console.error("Error al subir la lista de precios:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo leer la lista de precios.",
    }
  }
}

/** "No cambiaron los precios": la lista queda como está y se da por actualizada este mes. */
export async function confirmarListaSinCambiosAction(proveedorId: string): Promise<ActionResponse<null>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido || !auth.puedeAdministrar) {
      return { success: false, error: auth.error || "No autorizado" }
    }
    const id = z.string().uuid().parse(proveedorId)
    await confirmarListaSinCambios(id)
    revalidatePath(`/proveedores/${id}`)
    revalidatePath("/")
    return { success: true, data: null }
  } catch (error) {
    console.error("Error al confirmar la lista sin cambios:", error)
    return { success: false, error: "No se pudo guardar." }
  }
}

// ─── Tablas por medida desde el PDF del proveedor (ej: MagicRoll) ─────────────

// El PDF se lee en el navegador: llega el texto de cada página
const paginasPdfSchema = z.array(z.array(z.string().max(2000)).max(2000)).min(1).max(300)

async function validarListaMedida(proveedorId: string, paginas: unknown) {
  const auth = await tienePermisoModuloProveedores("administracion")
  if (!auth.permitido || !auth.puedeAdministrar) {
    throw new Error(auth.error || "No tenés permisos para actualizar listas de precios.")
  }
  return { id: z.string().uuid().parse(proveedorId), texto: paginasPdfSchema.parse(paginas) }
}

/** Lee el texto del PDF y muestra qué cambiaría en cada tabla, sin guardar. */
export async function revisarListaMedidaAction(
  proveedorId: string,
  paginas: string[][]
): Promise<ActionResponse<IRevisionListaMedida>> {
  try {
    const { id, texto } = await validarListaMedida(proveedorId, paginas)
    return { success: true, data: await revisarListaMedidaPdf(id, texto) }
  } catch (error) {
    console.error("Error al revisar la lista por medida:", error)
    return { success: false, error: error instanceof Error ? error.message : "No se pudo leer la lista." }
  }
}

/** Guarda los precios nuevos de las tablas que coinciden. */
export async function aplicarListaMedidaAction(
  proveedorId: string,
  paginas: string[][]
): Promise<ActionResponse<IRevisionListaMedida>> {
  try {
    const { id, texto } = await validarListaMedida(proveedorId, paginas)
    const resultado = await aplicarListaMedidaPdf(id, texto)
    revalidatePath(`/proveedores/${id}`)
    return { success: true, data: resultado }
  } catch (error) {
    console.error("Error al cargar la lista por medida:", error)
    return { success: false, error: error instanceof Error ? error.message : "No se pudo cargar la lista." }
  }
}

// ─── Lista de cortinas roller desde el PDF del proveedor (Rollershade) ────────

/** "Diciembre 2026" */
function mesActual(): string {
  const s = new Date().toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" })
  const t = s.replace(/ de /, " ")
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export async function revisarListaRollerAction(
  proveedorId: string,
  paginas: string[][]
): Promise<ActionResponse<IRevisionListaMedida>> {
  try {
    const { id, texto } = await validarListaMedida(proveedorId, paginas)
    return { success: true, data: await revisarListaRollerPdf(id, texto) }
  } catch (error) {
    console.error("Error al revisar la lista roller:", error)
    return { success: false, error: error instanceof Error ? error.message : "No se pudo leer la lista." }
  }
}

export async function aplicarListaRollerAction(
  proveedorId: string,
  paginas: string[][]
): Promise<ActionResponse<IRevisionListaMedida>> {
  try {
    const { id, texto } = await validarListaMedida(proveedorId, paginas)
    const resultado = await aplicarListaRollerPdf(id, texto, mesActual())
    revalidatePath(`/proveedores/${id}`)
    return { success: true, data: resultado }
  } catch (error) {
    console.error("Error al cargar la lista roller:", error)
    return { success: false, error: error instanceof Error ? error.message : "No se pudo cargar la lista." }
  }
}

// ─── Descuentos del proveedor (ej: promociones de Hunter Douglas) ─────────────

const fechaDescuentoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
  .nullable()

const descuentoProveedorSchema = z
  .object({
    id: z.string().uuid().optional(),
    proveedorId: z.string().uuid(),
    nombre: z.string().trim().min(1, "Poné un nombre").max(80),
    porcentaje: z.number().gt(0, "El porcentaje tiene que ser mayor a 0").max(90, "Máximo 90 %"),
    // "TODAS" o lista separada por comas (ej: "ALUMINIO,VERTICAL")
    familia: z
      .string()
      .max(200)
      .regex(/^(TODAS|(ENROLLABLE|DUO|ALUMINIO|MADERA|CELULAR|VERTICAL|PANEL|RIEL_SCORPIO|RIEL_EXTENSIBLE|MOTORIZACION)(,(ENROLLABLE|DUO|ALUMINIO|MADERA|CELULAR|VERTICAL|PANEL|RIEL_SCORPIO|RIEL_EXTENSIBLE|MOTORIZACION))*)$/, "Cortinas inválidas"),
    tiposTela: z.array(z.enum(["BLACK_OUT", "SCREEN", "DECORATIVA", "ESPECIAL"])).max(4),
    telas: z.array(z.string().trim().min(1).max(80)).max(40),
    desde: fechaDescuentoSchema,
    hasta: fechaDescuentoSchema,
  })
  .refine((d) => !d.desde || !d.hasta || d.desde <= d.hasta, { message: "La fecha de fin es anterior al inicio" })

export type DescuentoProveedorInput = z.infer<typeof descuentoProveedorSchema>

const aFecha = (f: string | null) => (f ? new Date(`${f}T00:00:00.000Z`) : null)

async function revalidarDescuentos(proveedorId: string) {
  revalidatePath(`/proveedores/${proveedorId}`)
  revalidatePath("/presupuestos", "layout")
}

/** Crea o edita un descuento. Si cambia la fecha de fin, se vuelve a avisar cuando venza. */
export async function guardarDescuentoProveedor(input: DescuentoProveedorInput): Promise<ActionResponse<{ id: string }>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido || !auth.puedeAdministrar) {
      return { success: false, error: auth.error || "No tenés permisos para cargar descuentos." }
    }
    const v = descuentoProveedorSchema.safeParse(input)
    if (!v.success) return { success: false, error: v.error.issues.map((e) => e.message).join(", ") }
    const { id, proveedorId, desde, hasta, ...resto } = v.data
    const data = { ...resto, porcentaje: Math.round(resto.porcentaje * 100) / 100, desde: aFecha(desde), hasta: aFecha(hasta) }

    if (id) {
      const existente = await prisma.descuentoProveedor.findUnique({ where: { id } })
      if (!existente || existente.proveedorId !== proveedorId) return { success: false, error: "El descuento no existe." }
      const cambioFin = (existente.hasta?.toISOString().slice(0, 10) ?? null) !== hasta
      await prisma.descuentoProveedor.update({
        where: { id },
        data: { ...data, ...(cambioFin ? { avisoVencidoEn: null } : {}) },
      })
      await revalidarDescuentos(proveedorId)
      return { success: true, data: { id } }
    }
    const creado = await prisma.descuentoProveedor.create({ data: { ...data, proveedorId } })
    await revalidarDescuentos(proveedorId)
    return { success: true, data: { id: creado.id } }
  } catch (error) {
    console.error("Error al guardar el descuento del proveedor:", error)
    return { success: false, error: "No se pudo guardar el descuento." }
  }
}

/** Saca un descuento (queda guardado como inactivo, deja de aplicarse en los presupuestos). */
export async function quitarDescuentoProveedor(id: string): Promise<ActionResponse<null>> {
  try {
    const auth = await tienePermisoModuloProveedores("administracion")
    if (!auth.permitido || !auth.puedeAdministrar) {
      return { success: false, error: auth.error || "No tenés permisos para cargar descuentos." }
    }
    const existente = await prisma.descuentoProveedor.findUnique({ where: { id: String(id) } })
    if (!existente) return { success: false, error: "El descuento no existe." }
    await prisma.descuentoProveedor.update({ where: { id: existente.id }, data: { activo: false } })
    await revalidarDescuentos(existente.proveedorId)
    return { success: true, data: null }
  } catch (error) {
    console.error("Error al quitar el descuento del proveedor:", error)
    return { success: false, error: "No se pudo quitar el descuento." }
  }
}
