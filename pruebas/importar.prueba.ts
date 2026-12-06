// Comparar el extracto con lo ya registrado: estado de cada fila y movimientos cercanos.
// Correr: npm run prueba:importar
import assert from "node:assert/strict";
import { cercanos, enlazable, estadoDe } from "../src/lib/importar/cruce.ts";
import type { FilaImport } from "../src/lib/importar/propuesta.ts";
import type { Registrado } from "../src/lib/datos/importaciones.ts";

let ok = 0;
const prueba = (nombre: string, f: () => void) => { f(); ok++; console.log("✓", nombre); };

const fila = (o: Partial<FilaImport> = {}): FilaImport => ({
  huella: "h1", incluir: true, fecha: "2026-11-11", descripcion: "TRANSF NEQUI", comercio: "Nequi", monto: 150000,
  sentido: "cargo", tipo: "egreso", contraparteId: null, categoriaId: null, nota: null, existe: false,
  sugerida: null, cruce: null, cuadra: null, ...o,
});
const reg = (o: Partial<Registrado> = {}): Registrado => ({
  id: 1, fecha: "2026-11-10", monto: 150000, tipo: "egreso", cuenta_id: 7, cuenta_destino_id: null,
  huella: null, huella_par: null, comercio: "Pago a Camila", notas: null, ...o,
});
const est = (f: FilaImport, rs: Registrado[], hs = new Set<string>(), us = new Set<number>()) => estadoDe(f, rs, 7, hs, us);

prueba("sin nada cerca → nuevo", () => assert.equal(est(fila(), []), "nuevo"));
prueba("mismo monto a 1 día → revisar", () => assert.equal(est(fila(), [reg()]), "revisar"));
prueba("mismo monto a 5 días → nuevo", () => assert.equal(est(fila(), [reg({ fecha: "2026-11-06" })]), "nuevo"));
prueba("otro monto → nuevo", () => assert.equal(est(fila(), [reg({ monto: 42000 })]), "nuevo"));
prueba("ingreso no se compara con un cargo", () => assert.equal(est(fila(), [reg({ tipo: "ingreso" })]), "nuevo"));
prueba("lo ya usado por otra fila no cuenta", () => assert.equal(est(fila(), [reg()], new Set(), new Set([1])), "nuevo"));
prueba("lo importado de este mismo extracto no cuenta", () =>
  assert.equal(est(fila(), [reg({ huella: "h0" })], new Set(["h0"])), "nuevo"));
prueba("existe / enlazado / omitido", () => {
  assert.equal(est(fila({ existe: true, incluir: false }), []), "existe");
  assert.equal(est(fila({ incluir: false, cruce: { accion: "enlazar", txId: 1, cuentaId: null } }), []), "enlazado");
  assert.equal(est(fila({ incluir: false, nota: "Cuota 2 de 6" }), [reg()]), "omitido");
});
prueba("cercanos ordena por cercanía y respeta el lado de la cuenta", () => {
  const rs = [reg({ id: 1, fecha: "2026-11-08" }), reg({ id: 2, fecha: "2026-11-12", monto: 5 }), reg({ id: 3, fecha: "2026-11-11", tipo: "ingreso" }), reg({ id: 4, fecha: "2026-11-01" })];
  assert.deepEqual(cercanos(fila(), rs, 7).map((t) => t.id), [2, 1]);
});
prueba("transferencia que sale de la cuenta cuenta como cargo; solo lo manual y sin unir se enlaza", () => {
  const t = reg({ tipo: "transferencia", cuenta_id: 7, cuenta_destino_id: 9 });
  assert.equal(est(fila(), [t]), "revisar");
  assert.equal(enlazable(t), true);
  assert.equal(enlazable(reg({ huella: "x" })), false);
  assert.equal(enlazable(reg({ huella_par: "y" })), false);
});

console.log(`\n${ok} pruebas de importar OK`);
