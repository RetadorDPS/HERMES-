/**
 * Datos de EJEMPLO inventados para la vista previa del panel de consumo. No son datos de nadie: la vista previa nunca enseña cifras
 * reales de la plataforma. La app real pide los datos al servidor (acción `consumo_admin`, solo administrador).
 */
import type { ResumenConsumoAdmin } from './resumen';

const HOY = '2027-01-15';
const dia = (atras: number) => new Date(Date.parse(`${HOY}T00:00:00Z`) - atras * 86_400_000).toISOString().slice(0, 10);
// Curvas suaves y deterministas (sin azar) para que la vista previa sea siempre igual
const cj = (i: number) => 180 + Math.round(90 * Math.sin(i / 3)) + (i % 7 === 0 ? 60 : 0);
const ali = (i: number) => 420 + Math.round(160 * Math.cos(i / 4));

export const CONSUMO_EJEMPLO: ResumenConsumoAdmin = {
  generadoEn: `${HOY}T12:00:00.000Z`,
  proveedores: Array.from({ length: 30 }, (_, i) => 29 - i).flatMap((atras) => [
    { proveedor: 'CJ_DROPSHIPPING', dia: dia(atras), llamadas: cj(atras), rechazos: 0, tope: null },
    { proveedor: 'ALIEXPRESS', dia: dia(atras), llamadas: ali(atras), rechazos: atras === 9 ? 1 : 0, tope: null },
  ]),
  registro: [
    { proveedor: 'ALIEXPRESS', origen: 'usuario', endpoint: 'aliexpress.ds.text.search', llamadas: 1480, puntos: null, errores: 6 },
    { proveedor: 'ALIEXPRESS', origen: 'vigilante', endpoint: 'aliexpress.ds.product.get', llamadas: 910, puntos: null, errores: 2 },
    { proveedor: 'CJ_DROPSHIPPING', origen: 'vigilante', endpoint: '/product/variant/query', llamadas: 620, puntos: 6200, errores: 0 },
    { proveedor: 'CJ_DROPSHIPPING', origen: 'usuario', endpoint: '/product/listV2', llamadas: 210, puntos: 10500, errores: 1 },
    { proveedor: 'CJ_DROPSHIPPING', origen: 'asistente', endpoint: '/logistic/freightCalculate', llamadas: 95, puntos: 950, errores: 0 },
  ],
  cuentaCj: { usadosHoy: 7400, totalDia: 50000, vistoEn: `${HOY}T11:58:00.000Z` },
  cuentasPorPlan: [
    { plan: 'TRIAL', version: '2027-01', cuentas: 120 },
    { plan: 'STARTER', version: '2027-01', cuentas: 18 },
    { plan: 'PRO', version: '2027-01', cuentas: 9 },
    { plan: 'PREMIUM', version: '2027-01', cuentas: 3 },
    { plan: 'TRIAL', version: 'legado', cuentas: 5 },
  ],
  sinLimite: 2,
  usoMes: [
    { tipo: 'PAGINA', usado: 1840 },
    { tipo: 'IMPORTACION', usado: 420 },
    { tipo: 'FICHA', usado: 260 },
    { tipo: 'COTIZACION_ENVIO', usado: 730 },
  ],
  productos: { publicados: 640, vigilados: 410 },
  avisos: [
    { tipo: 'pedido_nuevo', total: 37, conError: 0, sinProcesar: 0 },
    { tipo: 'producto_cambiado', total: 52, conError: 1, sinProcesar: 0 },
  ],
};
