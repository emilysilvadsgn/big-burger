-- Esquema inicial por estabelecimento (um banco D1 independente por cliente)
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  store_name TEXT NOT NULL,
  whatsapp_number TEXT,
  delivery_fee_cents INTEGER NOT NULL DEFAULT 0,
  min_order_cents INTEGER NOT NULL DEFAULT 0,
  is_open INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER REFERENCES categories(id),
  name TEXT NOT NULL,
  description TEXT,
  image_key TEXT,
  price_cents INTEGER NOT NULL CHECK(price_cents >= 0),
  available INTEGER NOT NULL DEFAULT 1,
  featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS product_option_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  selection_type TEXT NOT NULL CHECK(selection_type IN ('single','multiple')),
  required INTEGER NOT NULL DEFAULT 0,
  min_select INTEGER NOT NULL DEFAULT 0,
  max_select INTEGER
);
CREATE TABLE IF NOT EXISTS product_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES product_option_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_delta_cents INTEGER NOT NULL DEFAULT 0,
  available INTEGER NOT NULL DEFAULT 1
);
-- Sessões opacas armazenadas no D1 permitem revogação imediata no logout.
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions(expires_at);
-- Limite por IP em janela móvel simples para reduzir tentativas de senha.
CREATE TABLE IF NOT EXISTS admin_login_attempts (
  ip_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);

-- Cardápio demonstrativo atual, inserido apenas em bancos sem produtos.
-- Mantém o catálogo original disponível no primeiro deploy com D1.
INSERT OR IGNORE INTO categories(id,name,sort_order,active) VALUES
  (1,'Hambúrgueres',1,1),(2,'Acompanhamentos',2,1),(3,'Bebidas',3,1),(4,'Combos',4,1);
INSERT OR IGNORE INTO products(id,category_id,name,description,price_cents,available,featured,sort_order)
SELECT seed.id,seed.category_id,seed.name,seed.description,seed.price_cents,1,seed.featured,seed.id
FROM (SELECT 1 id,1 category_id,'Big Clássico' name,'Blend bovino 160g, queijo cheddar, alface, tomate e molho da casa no pão brioche.' description,2990 price_cents,1 featured
UNION ALL SELECT 2,1,'Duplo Defumado','Dois blends de smash, queijo prato, bacon e maionese defumada.',3690,1
UNION ALL SELECT 3,1,'Crocante BBQ','Burger 160g, onion rings, cheddar e barbecue artesanal.',3490,0
UNION ALL SELECT 4,2,'Batata da Casa','Batatas douradas e crocantes com tempero especial.',1690,1
UNION ALL SELECT 5,2,'Anéis de Cebola','Porção de onion rings empanadas e crocantes.',1890,0
UNION ALL SELECT 6,3,'Refrigerante Lata','Lata 350ml. Consulte os sabores disponíveis.',650,0
UNION ALL SELECT 7,3,'Milk-shake','Milk-shake cremoso 400ml.',1890,0
UNION ALL SELECT 8,4,'Combo Big','Big Clássico + batata pequena + refrigerante lata.',4490,1) seed
WHERE NOT EXISTS (SELECT 1 FROM products);
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 1,1,'Ponto da carne','single',1,1,1 WHERE EXISTS(SELECT 1 FROM products WHERE id=1) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=1);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 1,'Ao ponto',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=1) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=1 AND name='Ao ponto');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 1,'Bem passado',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=1) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=1 AND name='Bem passado');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 2,1,'Adicionais','multiple',0,0,NULL WHERE EXISTS(SELECT 1 FROM products WHERE id=1) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE id=2);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 2,'Bacon crocante',500 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=2) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=2 AND name='Bacon crocante');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 2,'Cheddar extra',400 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=2) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=2 AND name='Cheddar extra');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 2,'Cebola caramelizada',350 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=2) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=2 AND name='Cebola caramelizada');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 3,2,'Adicionais','multiple',0,0,NULL WHERE EXISTS(SELECT 1 FROM products WHERE id=2) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=2);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 3,'Bacon extra',500 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=3) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=3 AND name='Bacon extra');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 3,'Queijo extra',400 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=3) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=3 AND name='Queijo extra');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 4,3,'Remover ingredientes','multiple',0,0,NULL WHERE EXISTS(SELECT 1 FROM products WHERE id=3) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=3);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 4,'Sem cebola',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=4) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=4 AND name='Sem cebola');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 4,'Sem molho BBQ',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=4) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=4 AND name='Sem molho BBQ');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 5,4,'Adicionais','multiple',0,0,NULL WHERE EXISTS(SELECT 1 FROM products WHERE id=4) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=4);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 5,'Cheddar cremoso',500 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=5) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=5 AND name='Cheddar cremoso');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 5,'Bacon',500 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=5) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=5 AND name='Bacon');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 6,6,'Sabor','single',1,1,1 WHERE EXISTS(SELECT 1 FROM products WHERE id=6) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=6);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 6,'Cola',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=6) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=6 AND name='Cola');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 6,'Guaraná',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=6) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=6 AND name='Guaraná');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 6,'Laranja',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=6) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=6 AND name='Laranja');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 7,7,'Sabor','single',1,1,1 WHERE EXISTS(SELECT 1 FROM products WHERE id=7) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=7);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 7,'Chocolate',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=7) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=7 AND name='Chocolate');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 7,'Morango',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=7) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=7 AND name='Morango');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 7,'Ovomaltine',300 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=7) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=7 AND name='Ovomaltine');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 8,8,'Bebida','single',1,1,1 WHERE EXISTS(SELECT 1 FROM products WHERE id=8) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=8);
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 8,'Cola',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=8) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=8 AND name='Cola');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 8,'Guaraná',0 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=8) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=8 AND name='Guaraná');
INSERT INTO product_option_groups(id,product_id,name,selection_type,required,min_select,max_select)
SELECT 9,8,'Adicionais','multiple',0,0,NULL WHERE EXISTS(SELECT 1 FROM products WHERE id=8) AND NOT EXISTS(SELECT 1 FROM product_option_groups WHERE product_id=8 AND name='Adicionais');
INSERT INTO product_options(group_id,name,price_delta_cents) SELECT 9,'Cheddar extra no burger',400 WHERE EXISTS(SELECT 1 FROM product_option_groups WHERE id=9) AND NOT EXISTS(SELECT 1 FROM product_options WHERE group_id=9 AND name='Cheddar extra no burger');
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(phone)
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  public_code TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  fulfillment TEXT NOT NULL CHECK(fulfillment IN ('delivery','pickup')),
  address_json TEXT,
  payment_method TEXT NOT NULL CHECK(payment_method IN ('pix','card','cash')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending','approved','rejected','refunded','not_required')),
  order_status TEXT NOT NULL DEFAULT 'received',
  subtotal_cents INTEGER NOT NULL,
  delivery_fee_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  customer_notes TEXT,
  mp_order_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER,
  product_name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_price_cents INTEGER NOT NULL,
  options_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT
);
CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK(discount_type IN ('percent','fixed')),
  discount_value INTEGER NOT NULL,
  min_subtotal_cents INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  starts_at TEXT,
  ends_at TEXT
);
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON customers(phone);
