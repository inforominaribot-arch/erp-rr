// Módulo: Stock & Inventario
// Esquemas de validación Zod

import { z } from "zod"

export const UNIDADES_PRODUCTO = ["unidad", "metro", "metro2", "kg"] as const
export const TIPOS_MOVIMIENTO = ["INGRESO", "EGRESO", "AJUSTE"] as const

/** Tela de las listas de precios (y color) a la que corresponde el insumo */
export const telaVinculadaSchema = z.object({
  telaClave: z.string().trim().min(1).max(200),
  telaNombre: z.string().trim().min(1).max(200),
  telaColor: z.string().trim().min(1, "Poné el color de la tela").max(80),
})
export type TelaVinculada = z.infer<typeof telaVinculadaSchema>

export const productoSchema = z.object({
  codigo: z
    .string()
    .trim()
    .max(50, "El código no puede superar los 50 caracteres")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim().toUpperCase() : null)),
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(150, "El nombre no puede superar los 150 caracteres"),
  descripcion: z
    .string()
    .trim()
    .max(500, "La descripción no puede superar los 500 caracteres")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  unidadMedida: z.enum(UNIDADES_PRODUCTO).default("unidad"),
  stockActual: z.coerce
    .number()
    .min(0, "El stock no puede ser negativo")
    .default(0),
  stockMinimo: z.coerce
    .number()
    .min(0, "El stock mínimo no puede ser negativo")
    .default(0),
  precio: z.coerce
    .number()
    .min(0, "El precio no puede ser negativo")
    .optional()
    .nullable()
    .transform((val) => (val !== undefined && val !== null && !isNaN(val) ? val : null)),
  imagen: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  activo: z.boolean().default(true),
  /** undefined = no tocar · null = sin vincular */
  tela: telaVinculadaSchema.nullable().optional(),
}).refine((p) => !p.tela || p.unidadMedida === "metro", {
  message: "Para descontar la tela de los presupuestos, el insumo tiene que estar en metros lineales",
})

export type ProductoInput = z.infer<typeof productoSchema>

export const movimientoManualSchema = z.object({
  productoId: z.string().uuid("Seleccione un producto válido"),
  tipo: z.enum(TIPOS_MOVIMIENTO),
  cantidad: z.coerce
    .number()
    .min(0.01, "La cantidad debe ser mayor a 0"),
  motivo: z
    .string()
    .trim()
    .min(3, "El motivo debe tener al menos 3 caracteres")
    .max(250, "El motivo no puede superar los 250 caracteres"),
})

export type MovimientoManualInput = z.infer<typeof movimientoManualSchema>

export const itemRemitoSchema = z.object({
  /** Insumo que ya está en Stock… */
  productoId: z.string().uuid("Producto requerido").optional().nullable(),
  /** …o uno nuevo que se crea al confirmar el remito (ej: una tela que todavía no estaba cargada) */
  nuevoInsumo: z
    .object({
      nombre: z.string().trim().min(2, "Poné el nombre del insumo nuevo").max(120),
      codigo: z
        .string()
        .trim()
        .max(50)
        .optional()
        .nullable()
        .transform((v) => (v ? v.toUpperCase() : null)),
      unidadMedida: z.enum(["unidad", "metro", "metro2", "kg"]),
      tela: telaVinculadaSchema.nullable().optional(),
    })
    .optional()
    .nullable(),
  cantidad: z.coerce
    .number()
    .min(0.01, "La cantidad debe ser mayor a 0"),
  costoUnitario: z.coerce
    .number()
    .min(0, "El costo unitario no puede ser negativo")
    .optional()
    .nullable(),
}).refine((it) => !!it.productoId || !!it.nuevoInsumo, {
  message: "Elegí un insumo o cargá uno nuevo en cada renglón",
})

export const ingresoRemitoSchema = z.object({
  numeroRemito: z
    .string()
    .trim()
    .min(1, "El número de remito es obligatorio")
    .max(50, "El número de remito no puede superar 50 caracteres"),
  proveedorNombre: z
    .string()
    .trim()
    .min(2, "El nombre del proveedor es obligatorio")
    .max(100, "El nombre del proveedor no puede superar 100 caracteres"),
  proveedorId: z.string().uuid().optional().nullable(),
  fecha: z
    .string()
    .trim()
    .min(1, "La fecha es obligatoria"),
  fotoRemitoUrl: z.string().optional().nullable(),
  observaciones: z
    .string()
    .trim()
    .max(500, "Las observaciones no pueden superar 500 caracteres")
    .optional()
    .nullable(),
  items: z.array(itemRemitoSchema).min(1, "Debe ingresar al menos un ítem al remito"),
})

export type IngresoRemitoInput = z.infer<typeof ingresoRemitoSchema>

export const importarFilaCSVStockSchema = z.object({
  codigo: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim().toUpperCase() : null)),
  nombre: z.string().min(1, "El nombre del producto es obligatorio"),
  descripcion: z.string().optional().nullable(),
  unidad_medida: z.string().default("unidad"),
  stock_actual: z.coerce.number().default(0),
  stock_minimo: z.coerce.number().default(0),
  precio_costo: z.coerce.number().optional().nullable(),
  imagen: z.string().optional().nullable(),
})

export type ImportarFilaCSVStockInput = z.infer<typeof importarFilaCSVStockSchema>
