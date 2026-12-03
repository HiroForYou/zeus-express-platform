-- Esquema inicial. Reproduce el que TypeORM generaba sobre SQLite (back/data/zeus.sqlite):
-- mismas tablas, columnas, valores por defecto, restricciones UNIQUE, claves foráneas e índices.
-- Fechas: texto UTC "YYYY-MM-DD HH:MM:SS.SSS". eta_date: "YYYY-MM-DD". Booleanos: 0/1.

CREATE TABLE IF NOT EXISTS "users" (
  "id" varchar PRIMARY KEY NOT NULL,
  "email" varchar(255) NOT NULL,
  "password_hash" text NOT NULL,
  "full_name" varchar(255) NOT NULL,
  "dni" varchar(8),
  "phone" varchar(15),
  "user_type" varchar(20) NOT NULL DEFAULT ('individual'),
  "role" varchar(20) NOT NULL DEFAULT ('operator'),
  "created_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  "updated_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  CONSTRAINT "UQ_users_email" UNIQUE ("email"),
  CONSTRAINT "UQ_users_dni" UNIQUE ("dni")
);

CREATE TABLE IF NOT EXISTS "pricing_rates" (
  "id" varchar PRIMARY KEY NOT NULL,
  "origin" varchar(100) NOT NULL DEFAULT ('Lima'),
  "destination" varchar(100) NOT NULL,
  "package_size" varchar(10) NOT NULL,
  "price" decimal(10,2) NOT NULL,
  "active" boolean NOT NULL DEFAULT (1),
  "created_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  "updated_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
);

CREATE TABLE IF NOT EXISTS "shipments" (
  "id" varchar PRIMARY KEY NOT NULL,
  "tracking_code" varchar(50) NOT NULL,
  "sender_id" varchar(36),
  "sender_name" varchar(255) NOT NULL,
  "sender_dni" varchar(8),
  "sender_phone" varchar(15) NOT NULL,
  "sender_email" varchar(255),
  "origin_address" text NOT NULL,
  "recipient_name" varchar(255) NOT NULL,
  "recipient_phone" varchar(15) NOT NULL,
  "destination_city" varchar(100) NOT NULL,
  "destination_address" text,
  "package_size" varchar(10) NOT NULL,
  "package_weight" decimal(10,2) NOT NULL,
  "package_description" text,
  "price" decimal(10,2) NOT NULL,
  "status" varchar(20) NOT NULL DEFAULT ('registered'),
  "current_location" varchar(255),
  "eta_date" date,
  "payment_status" varchar(20) NOT NULL DEFAULT ('cod'),
  "payment_method" varchar(50),
  "payment_reference" varchar(100),
  "payment_date" datetime,
  "created_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  "updated_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  "delivered_at" datetime,
  CONSTRAINT "UQ_shipments_tracking_code" UNIQUE ("tracking_code"),
  CONSTRAINT "FK_shipments_sender" FOREIGN KEY ("sender_id") REFERENCES "users" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE IF NOT EXISTS "tracking_history" (
  "id" varchar PRIMARY KEY NOT NULL,
  "shipment_id" varchar(36) NOT NULL,
  "shipment_type" varchar(20) NOT NULL,
  "status" varchar(50) NOT NULL,
  "location" varchar(255),
  "notes" text,
  "changed_by" varchar(36),
  "created_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
);

CREATE TABLE IF NOT EXISTS "refresh_tokens" (
  "id" varchar PRIMARY KEY NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "token_hash" text NOT NULL,
  "expires_at" datetime NOT NULL,
  "revoked" boolean NOT NULL DEFAULT (0),
  "created_at" datetime NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
  CONSTRAINT "UQ_refresh_tokens_token_hash" UNIQUE ("token_hash"),
  CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "idx_refresh_tokens_hash" ON "refresh_tokens" ("token_hash");
