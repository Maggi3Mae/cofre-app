-- «Me deben»: abono en especie («Pagó algo por mí»). La persona pagó algo tuyo en vez de darte la plata.
-- Se guarda como un egreso con categoría (es un gasto tuyo: cuenta en presupuestos y reportes) marcado con
-- prestamo_especie_id: cuenta como abono del préstamo y, como «Dar por perdido», NO toca el saldo de la cuenta
-- (cuenta_id es solo donde se anota: la plata nunca pasó por tus cuentas).
ALTER TABLE transacciones ADD COLUMN prestamo_especie_id INTEGER REFERENCES prestamos(id) ON DELETE SET NULL;
CREATE INDEX idx_tx_prestamo_especie ON transacciones(prestamo_especie_id) WHERE prestamo_especie_id IS NOT NULL;
