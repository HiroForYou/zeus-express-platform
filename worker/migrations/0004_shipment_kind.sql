-- "Tipo de envío" del formulario de paquetería (mejoras.pdf, pág. 3): paquete o encomienda.
-- Los envíos existentes quedan como 'paquete'.
ALTER TABLE "shipments" ADD COLUMN "shipment_kind" varchar(20) NOT NULL DEFAULT ('paquete');
