-- PostgreSQL Schema cho Website Cửa Hàng Bách Hóa Online (Nhiệm vụ 2: Vouchers & Reviews)
-- Chạy file này trên PostgreSQL nếu muốn khởi tạo thủ công, hoặc cấu hình DATABASE_URL để API tự động khởi tạo.

CREATE TABLE IF NOT EXISTS vouchers (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('percent', 'fixed', 'freeship')),
  value INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER NOT NULL DEFAULT 0,
  min_order INTEGER NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vouchers_code ON vouchers (UPPER(code));

CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(64) PRIMARY KEY,
  product_id VARCHAR(64) NOT NULL,
  product_slug VARCHAR(255) NOT NULL,
  product_name VARCHAR(255) DEFAULT '',
  author_name VARCHAR(150) NOT NULL,
  author_email VARCHAR(200) DEFAULT '',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews (product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_slug ON reviews (product_slug);

CREATE TABLE IF NOT EXISTS store_accounts (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(200) UNIQUE NOT NULL,
  phone VARCHAR(50) DEFAULT '',
  role VARCHAR(40) NOT NULL DEFAULT 'customer',
  address TEXT DEFAULT '',
  member_level VARCHAR(100) NOT NULL DEFAULT 'Thành viên Mới',
  points INTEGER NOT NULL DEFAULT 50,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_sessions (
  token_hash VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES store_accounts(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS store_orders (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) UNIQUE NOT NULL,
  order_status VARCHAR(40) NOT NULL DEFAULT 'pending',
  payment_status VARCHAR(40) NOT NULL DEFAULT 'pending',
  total INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO vouchers (id, code, name, type, value, max_discount, min_order, usage_limit, used_count, start_date, end_date, is_active, description)
VALUES
  ('vc-01', 'NHUNGOC10', 'Giảm 10% toàn đơn', 'percent', 10, 50000, 100000, 100, 23, '2026-01-01', '2026-12-31', TRUE, 'Giảm 10% tổng đơn hàng, tối đa 50.000₫. Áp dụng cho đơn từ 100.000₫.'),
  ('vc-02', 'TAPHOA20K', 'Giảm thẳng 20.000₫', 'fixed', 20000, 20000, 150000, 200, 67, '2026-01-01', '2026-12-31', TRUE, 'Giảm trực tiếp 20.000₫ cho đơn hàng từ 150.000₫.'),
  ('vc-03', 'FREESHIP', 'Miễn phí giao hàng', 'freeship', 0, 30000, 0, 500, 142, '2026-01-01', '2026-12-31', TRUE, 'Miễn phí vận chuyển cho tất cả đơn hàng.'),
  ('vc-04', 'KHACHMOI50K', 'Khách mới giảm 50.000₫', 'fixed', 50000, 50000, 200000, 50, 12, '2026-01-01', '2026-12-31', TRUE, 'Ưu đãi dành riêng cho khách hàng mới, giảm 50.000₫ cho đơn từ 200.000₫.'),
  ('vc-05', 'SALE15', 'Giảm 15% (tối đa 80k)', 'percent', 15, 80000, 300000, 30, 30, '2026-06-01', '2026-06-30', FALSE, 'Giảm 15% tổng đơn hàng, tối đa 80.000₫. Đã hết lượt sử dụng.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO reviews (id, product_id, product_slug, product_name, author_name, author_email, rating, comment, is_verified_purchase, helpful_count, created_at)
VALUES
  ('rev-01', 'sp-01', 'mi-hao-hao-tom-chua-cay-goi-75g', 'Mì Hảo Hảo tôm chua cay gói 75g', 'Nguyễn Văn Tuấn', 'khachhang@bachhoanhungoc.com', 5, 'Mì date rất mới, đóng thùng cẩn thận không bị nát vụn. Giao siêu nhanh trong vòng chưa tới 2 tiếng!', TRUE, 14, '2026-10-15T09:20:00.000Z'),
  ('rev-02', 'sp-01', 'mi-hao-hao-tom-chua-cay-goi-75g', 'Mì Hảo Hảo tôm chua cay gói 75g', 'Trần Thị Mai', 'mai.tran@gmail.com', 5, 'Giá tốt hơn mua ngoài tiệm, lại được áp mã NHUNGOC10 nên tiết kiệm được kha khá.', TRUE, 9, '2026-10-17T14:10:00.000Z'),
  ('rev-03', 'sp-02', 'dau-an-simply-nguyen-chat-can-1l', 'Dầu Ăn Simply Nguyên Chất Can 1L', 'Lê Hoàng Nam', 'namle@gmail.com', 5, 'Dầu ăn chính hãng, can niêm phong kỹ, hạn sử dụng còn tới cuối năm sau.', TRUE, 6, '2026-10-16T11:30:00.000Z'),
  ('rev-04', 'sp-03', 'gao-thom-st25-thuong-hang-tui-5kg', 'Gạo Thơm ST25 Thượng Hạng Túi 5Kg', 'Phạm Thị Lan', 'lanpham@gmail.com', 5, 'Gạo ST25 nấu cơm dẻo thơm, cả nhà ăn rất thích. Sẽ ủng hộ cửa hàng dài lâu.', TRUE, 11, '2026-10-18T16:45:00.000Z')
ON CONFLICT (id) DO NOTHING;
