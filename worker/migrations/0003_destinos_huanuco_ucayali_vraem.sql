-- Destinos nuevos de paquetería (mejoras.pdf, pág. 3): rutas Huánuco - Ucayali y Ayacucho - VRAEM.
-- Pucallpa, Pichari y San Francisco ya existían. Tarapoto, Ayacucho y Cajamarca se mantienen.
--
-- Precios deducidos de las tarifas existentes (el cliente no los envió; el admin puede editarlos):
--   Sobre, XXS, XS y S cuestan igual en todas las rutas: 8, 8, 10 y 12.
--   M / L por cercanía a destinos conocidos: Ayacucho 14/16, Pucallpa 14/18,
--   Pichari y San Francisco 16/20, Tarapoto 17/22.
-- IDs fijos (UUID v5) para que volver a aplicar no duplique filas.

-- Huánuco: M 14, L 16 (tramo Lima - Huánuco, más corto que Ayacucho)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('9f541ee4-7377-5a96-9858-f7ce5d1b43eb', 'Lima', 'Huánuco', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('55ed39aa-202d-54bb-bbaa-205e43195aed', 'Lima', 'Huánuco', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('5610be35-806b-5c44-93df-14b53c4927be', 'Lima', 'Huánuco', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('3d26cdf1-b22f-52cc-a026-abed264a017d', 'Lima', 'Huánuco', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('4baf1d61-a5e5-5581-8893-162fdbb08e8d', 'Lima', 'Huánuco', 'M', 14, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('7167f835-c382-5b98-bd90-244c9459a83f', 'Lima', 'Huánuco', 'L', 16, 1);

-- Tingo María: M 14, L 16 (corredor Huánuco - Pucallpa, antes de la selva)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('c3bc54c5-9b38-5478-a087-fba01e086f84', 'Lima', 'Tingo María', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('60df8633-2373-5deb-a6da-9d21da6c0275', 'Lima', 'Tingo María', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('33d5be56-2f38-59db-a9c1-de29344f5cec', 'Lima', 'Tingo María', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('4a2f6792-f17e-5340-8eb8-28231f9f6d21', 'Lima', 'Tingo María', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('b06a1fdf-9400-5e3d-b59c-e7a9dc362283', 'Lima', 'Tingo María', 'M', 14, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('65c57591-c87a-55fa-b4a0-a67e5ef09779', 'Lima', 'Tingo María', 'L', 16, 1);

-- Aguaytía: M 14, L 18 (corredor de Pucallpa)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('45fe8f0f-2d8f-54ad-bdd4-3c6d35bd1e4a', 'Lima', 'Aguaytía', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('a2dbb4fc-89d6-5678-84f1-00a1ad39d426', 'Lima', 'Aguaytía', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('a108606f-d87b-59a0-991a-ef924fd54926', 'Lima', 'Aguaytía', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('7dc47a70-0a33-5651-8b73-4d76741b6100', 'Lima', 'Aguaytía', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('62fe4ea1-f9f1-5ceb-8f7a-da923015bb2f', 'Lima', 'Aguaytía', 'M', 14, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('c3466169-6a44-5001-af1a-4f80488e7e77', 'Lima', 'Aguaytía', 'L', 18, 1);

-- San Alejandro: M 14, L 18 (corredor de Pucallpa)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('381d519a-1ebf-566e-84dc-0c801523ab90', 'Lima', 'San Alejandro', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('596df0e1-14cf-5872-9965-bf0af68b6c4e', 'Lima', 'San Alejandro', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('1e937621-fbce-51c6-9aeb-6cc118bd6a3b', 'Lima', 'San Alejandro', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('5d593af6-8120-5db8-b947-d0595415bd67', 'Lima', 'San Alejandro', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('f4efd6fe-24aa-50b4-86d3-f558b82ec617', 'Lima', 'San Alejandro', 'M', 14, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('41781c61-80ec-5fe6-8c02-d3314aec0a54', 'Lima', 'San Alejandro', 'L', 18, 1);

-- Neshuya: M 14, L 18 (corredor de Pucallpa)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('a60defd3-24de-5329-85f3-1bfa5cedde24', 'Lima', 'Neshuya', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('1814a29e-34a8-5351-86a9-505c95b1f16b', 'Lima', 'Neshuya', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('0efdc4c3-1198-5407-af6e-59cff4936876', 'Lima', 'Neshuya', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('6914497e-b905-5c6e-a2f2-f33f6929dee3', 'Lima', 'Neshuya', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('1f718400-7a63-5172-b5ab-56f0c343fda6', 'Lima', 'Neshuya', 'M', 14, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('eea5859d-1651-52a5-b533-936eb51bc814', 'Lima', 'Neshuya', 'L', 18, 1);

-- Curimaná: M 16, L 20 (desvío desde Neshuya por vía secundaria)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('be2ebe9d-d672-53fb-8051-450286277d7f', 'Lima', 'Curimaná', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('cef18865-726e-56fb-b5c7-e642baf6ad1d', 'Lima', 'Curimaná', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('4682fb35-67ff-5b9d-97df-7288d88d9311', 'Lima', 'Curimaná', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('bde6d9a2-9fd4-54e5-ba64-076d06998a6a', 'Lima', 'Curimaná', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('a630e9ca-9668-5fd0-ad38-0046a7ec1d6f', 'Lima', 'Curimaná', 'M', 16, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('198c854a-308a-5d5f-af4b-020859780b77', 'Lima', 'Curimaná', 'L', 20, 1);

-- Huanta: M 14, L 16 (a una hora de Ayacucho por vía asfaltada)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('d383ae06-7034-5aaf-b460-eeaf13d46ba0', 'Lima', 'Huanta', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('b823158e-cbd8-56e8-ba25-c649677b2236', 'Lima', 'Huanta', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('34d784ef-3181-567b-aa8b-40c5559af4fb', 'Lima', 'Huanta', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('ea1e50eb-25bf-5836-9f22-772604f79fc9', 'Lima', 'Huanta', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('fc1c5cea-32d5-5c9f-83cb-85772e923c1f', 'Lima', 'Huanta', 'M', 14, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('ec200ecc-4338-548e-9a67-10bd23a7088e', 'Lima', 'Huanta', 'L', 16, 1);

-- San Miguel: M 15, L 18 (entre Ayacucho y el VRAEM)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('5d3cf335-7158-512f-b01e-03463b80a379', 'Lima', 'San Miguel', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('e9e5383c-3935-5b54-a8f9-e5a89119c7e0', 'Lima', 'San Miguel', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('fafe4b3b-6be6-56a6-bce7-9f9262eb5f06', 'Lima', 'San Miguel', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('b0dfbceb-b595-5d9e-9526-f6a10f7ec780', 'Lima', 'San Miguel', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('7c262e6e-94ba-5f8e-9de5-2f4f4d940aa1', 'Lima', 'San Miguel', 'M', 15, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('42690018-51d8-5ca1-904d-3bcf67252b0b', 'Lima', 'San Miguel', 'L', 18, 1);

-- Tambo: M 15, L 18 (entre Ayacucho y el VRAEM)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('86a8e0aa-e61b-5c9f-bf65-bc7891ba4d4b', 'Lima', 'Tambo', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('e4159183-865e-57be-be72-403b60d5d97e', 'Lima', 'Tambo', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('55c59e67-1f4b-534d-af6a-a8f0e0ad0296', 'Lima', 'Tambo', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('c9944189-a95a-5208-bb24-229f73cbdbdf', 'Lima', 'Tambo', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('950ac5fd-922f-5f01-aae6-bed7f3e42ab1', 'Lima', 'Tambo', 'M', 15, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('2ae0aa32-ec65-5850-ad67-e02e7d814ac1', 'Lima', 'Tambo', 'L', 18, 1);

-- Kimbiri: M 16, L 20 (VRAEM, frente a San Francisco)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('050c8f23-af74-5216-932c-faead95554fb', 'Lima', 'Kimbiri', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('e834a1b8-9c81-5d66-ad7c-21b234f2ab09', 'Lima', 'Kimbiri', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('d9a46231-bfc4-523a-a3ea-4276194ee23e', 'Lima', 'Kimbiri', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('8b250b84-c2d5-5485-8408-a9129e05ce30', 'Lima', 'Kimbiri', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('882b00a2-dda1-5a0a-a007-83503825b349', 'Lima', 'Kimbiri', 'M', 16, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('e04defd8-5360-5108-b9ac-999c07d8c655', 'Lima', 'Kimbiri', 'L', 20, 1);

-- Santa Rosa: M 16, L 20 (VRAEM)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('169b2d6d-4a90-5ea2-8379-5c7fec6c1f87', 'Lima', 'Santa Rosa', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('086fcef0-31ec-5984-a228-6b29acc8537a', 'Lima', 'Santa Rosa', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('0ee0bb11-f361-5b2a-913c-64825f55d819', 'Lima', 'Santa Rosa', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('b1d46cef-a77d-5a23-9952-3df41bc5e8c7', 'Lima', 'Santa Rosa', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('1ad2aba2-2854-5fbe-8cde-e5a47c18d7a3', 'Lima', 'Santa Rosa', 'M', 16, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('cb524d9a-7dd7-51d8-8709-1700e7ae493f', 'Lima', 'Santa Rosa', 'L', 20, 1);

-- Samugari: M 16, L 20 (VRAEM)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('63c1ba3b-31ee-5ca4-9af8-d757f0e7d645', 'Lima', 'Samugari', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('49539e8a-f419-5345-baf4-2a16c155f98e', 'Lima', 'Samugari', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('630f71ff-6ea7-5ea0-bed0-1048662850dd', 'Lima', 'Samugari', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('28d0f383-3d18-5294-8519-395b4f57c4cb', 'Lima', 'Samugari', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('06afae6b-4ef5-5913-952b-5a78e4edb9a5', 'Lima', 'Samugari', 'M', 16, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('f5cae2cc-5c5d-5267-aa38-087390d0b5bc', 'Lima', 'Samugari', 'L', 20, 1);

-- Sivia: M 16, L 20 (VRAEM)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('5ecf423d-9808-568d-8285-693d425f6a3e', 'Lima', 'Sivia', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('0cb72300-8989-5587-8b4f-8b4a437ff24b', 'Lima', 'Sivia', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('02662f7b-0ed3-5d59-9c55-f9524ed76ef8', 'Lima', 'Sivia', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('a77b3c18-c877-5114-90b1-bfeb55a414c8', 'Lima', 'Sivia', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('c28a6e5f-1eca-56ea-bee2-87714918dbae', 'Lima', 'Sivia', 'M', 16, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('6a4f799f-972d-5586-987b-5d16eca5cd42', 'Lima', 'Sivia', 'L', 20, 1);

-- Mantaro: M 16, L 20 (VRAEM, distrito de Pichari)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('f4976ad7-52a1-5f54-ac0b-2574c63baf44', 'Lima', 'Mantaro', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('f58e87ee-bc30-55c7-8d0a-87220b849559', 'Lima', 'Mantaro', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('0961fc37-cf82-5571-9fd2-c7cd6a0e2b28', 'Lima', 'Mantaro', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('882fd79c-9ce3-53cb-892c-c3386369cc4c', 'Lima', 'Mantaro', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('d1279d8a-c0c1-557d-8aed-16c76080dec1', 'Lima', 'Mantaro', 'M', 16, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('09a5463c-c27c-5eb2-8724-b9dfbdd756a4', 'Lima', 'Mantaro', 'L', 20, 1);

-- Llochegua: M 17, L 22 (VRAEM, más allá de Pichari)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('ac8f1d21-9115-5a2a-87af-645ac4a60a13', 'Lima', 'Llochegua', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('bd0347d7-d8a6-50a5-8c66-b28c17700f47', 'Lima', 'Llochegua', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('07ea2a2e-4c5d-58ec-a38b-6084463089e6', 'Lima', 'Llochegua', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('7956e030-6832-510c-b6b5-797ad921e5d1', 'Lima', 'Llochegua', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('aaa18f3e-6b1e-52d8-aac2-635b84cb71ca', 'Lima', 'Llochegua', 'M', 17, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('a5c34b4a-9a0f-5404-a578-1553750a59bc', 'Lima', 'Llochegua', 'L', 22, 1);

-- Canayre: M 17, L 22 (VRAEM, el punto más alejado de la ruta)
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('15baf69e-40c0-5e58-a2d6-96631d229154', 'Lima', 'Canayre', 'envelope', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('70063cf4-0a7f-5a2a-9e9c-93b8a9bc0f80', 'Lima', 'Canayre', 'XXS', 8, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('9c815117-0057-5634-bd06-8333900c0526', 'Lima', 'Canayre', 'XS', 10, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('04db5975-539a-533a-bc0a-ab8ce86ae0e6', 'Lima', 'Canayre', 'S', 12, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('bbac265b-593e-532e-9b58-a901e0a4e2ca', 'Lima', 'Canayre', 'M', 17, 1);
INSERT OR IGNORE INTO "pricing_rates" ("id", "origin", "destination", "package_size", "price", "active") VALUES ('36878540-acc8-5931-b12e-72694a6e1a05', 'Lima', 'Canayre', 'L', 22, 1);
