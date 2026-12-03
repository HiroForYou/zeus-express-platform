-- Índice nuevo (no existía en el modelo original; no cambia datos ni contratos).
-- El historial se consulta siempre por envío. Sin índice, D1 recorre la tabla entera
-- y cada fila leída cuenta para la cuota gratuita de filas leídas.
CREATE INDEX IF NOT EXISTS "idx_tracking_history_shipment"
  ON "tracking_history" ("shipment_id", "shipment_type", "created_at");
