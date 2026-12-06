// «Me deben»: abonos a una cuenta y en especie («Pagó algo por mí»), sobre SQLite real.
// Correr: npm run prueba:medeben
import assert from "node:assert/strict";
import { crearCuenta, listarCuentas } from "../src/lib/datos/cuentas.ts";
import { listarCategorias } from "../src/lib/datos/categorias.ts";
import {
  crearPersona, crearPrestamo, abonarPrestamo, abonarEnEspecie, obtenerPrestamo, totalTeDeben,
  movimientosPrestamo, eliminarPrestamo,
} from "../src/lib/datos/medeben.ts";
import { listarTransacciones, eliminarTransacciones } from "../src/lib/datos/transacciones.ts";

let ok = 0;
const prueba = async (nombre: string, f: () => Promise<void>) => { await f(); ok++; console.log("✓", nombre); };
const $ = (pesos: number) => pesos * 100;

const ahorros = await crearCuenta({
  nombre: "Ahorros", tipo: "debito", moneda: "COP", banco: null, ultimos4: null, saldo_inicial: $(1_000_000),
  cupo: null, dia_corte: null, dia_pago: null, tasa_ea: null, interes_una_cuota: false, comision_internacional: 0.029, principal: true,
});
const saldo = async () => (await listarCuentas()).find((c) => c.id === ahorros)!.saldo;
const mercado = (await listarCategorias()).find((c) => c.tipo === "egreso")!;
const juan = await crearPersona("Juan");
const prestamo = await crearPrestamo({ persona_id: juan, monto: $(300_000), fecha: "2026-10-01", fecha_acordada: null,
  descripcion: null, cuenta_origen_id: ahorros });

await prueba("el préstamo sale de la cuenta", async () => {
  assert.equal(await saldo(), $(700_000));
  assert.equal(await totalTeDeben(), $(300_000));
});

await prueba("abono a una cuenta: suma al saldo y baja lo pendiente", async () => {
  await abonarPrestamo(prestamo, ahorros, $(50_000), "2026-10-05");
  assert.equal(await saldo(), $(750_000));
  assert.equal((await obtenerPrestamo(prestamo)).calculo.pendiente, $(250_000));
});

await prueba("abono en especie: baja lo pendiente, NO toca el saldo y queda como gasto con categoría", async () => {
  await abonarEnEspecie(prestamo, { monto: $(80_000), categoriaId: mercado.id, descripcion: "  Mercado   en D1 ", fecha: "2026-10-10" });
  const p = await obtenerPrestamo(prestamo);
  assert.equal(p.calculo.abonado, $(130_000));
  assert.equal(p.calculo.pendiente, $(170_000));
  assert.equal(await totalTeDeben(), $(170_000));
  assert.equal(await saldo(), $(750_000), "el saldo de la cuenta no cambia");
  const [t] = (await listarTransacciones({ limite: 50 })).filter((x) => x.comercio === "Mercado en D1");
  assert.ok(t, "se ve en Movimientos");
  assert.equal(t.tipo, "egreso");
  assert.equal(t.categoria_id, mercado.id);
  assert.equal(t.cuenta_nombre, "Pagó Juan");
  assert.equal(t.prestamo_persona_id, juan, "abre «Me deben» al tocarlo");
});

await prueba("historial: aparece como «especie» con lo que pagó", async () => {
  const m = (await movimientosPrestamo({ prestamoId: prestamo })).find((x) => x.tipo === "especie")!;
  assert.equal(m.detalle, "Mercado en D1");
  assert.equal(m.monto, $(80_000));
});

await prueba("validaciones: más que lo pendiente, sin descripción, categoría de ingreso", async () => {
  await assert.rejects(abonarEnEspecie(prestamo, { monto: $(999_999), categoriaId: null, descripcion: "x" }), /pendiente/);
  await assert.rejects(abonarEnEspecie(prestamo, { monto: $(1_000), categoriaId: null, descripcion: "  " }), /qué pagó/);
  const ingreso = (await listarCategorias()).find((c) => c.tipo === "ingreso");
  if (ingreso) await assert.rejects(abonarEnEspecie(prestamo, { monto: $(1_000), categoriaId: ingreso.id, descripcion: "x" }), /gastos/);
});

await prueba("borrarlo desde Movimientos devuelve lo pendiente", async () => {
  const t = (await listarTransacciones({ limite: 50 })).find((x) => x.comercio === "Mercado en D1")!;
  await eliminarTransacciones([t.id]);
  assert.equal((await obtenerPrestamo(prestamo)).calculo.pendiente, $(250_000));
  assert.equal(await saldo(), $(750_000));
});

await prueba("pagar todo en especie deja el préstamo «pagado»", async () => {
  await abonarEnEspecie(prestamo, { monto: $(250_000), categoriaId: null, descripcion: "Arriendo de la finca", fecha: "2026-10-20" });
  assert.equal((await obtenerPrestamo(prestamo)).calculo.estado, "pagado");
  assert.equal(await totalTeDeben(), 0);
});

await prueba("eliminar el préstamo borra también los abonos en especie", async () => {
  await eliminarPrestamo(prestamo);
  assert.equal((await listarTransacciones({ limite: 50 })).length, 0);
  assert.equal(await saldo(), $(1_000_000));
});

console.log(`\n${ok} pruebas de «Me deben» OK`);
