# Website Cửa Hàng Tạp Hóa Online (website_cua_hang_tap_hoa_onl)

Dự án website bán hàng trực tuyến cho cửa hàng tạp hóa.

## Danh sách nhánh (Branches)
- main: Nhánh chính (Production)
- 	est: Nhánh kiểm thử (Testing/Staging)
- Nhat: Nhánh phát triển của Nhật
- Phat: Nhánh phát triển của Phát
- Quoc: Nhánh phát triển của Quốc

## Chạy nhiệm vụ 4 trên Windows

Mở PowerShell tại thư mục chứa `docker-compose.yml`. Khởi động Docker Desktop ở chế độ Linux containers rồi chạy:

```powershell
Copy-Item .env.example .env
docker compose up -d --build dev
docker compose exec dev npm run db:seed
```

Mở http://localhost:3001/account/register để tạo tài khoản. Lệnh đầu dùng cho lần thiết lập đầu tiên. Compose chờ PostgreSQL sẵn sàng và chạy migration trước khi khởi động Next.js. Dữ liệu được lưu trong volume `pgdata`. Chạy `docker compose down` để dừng và giữ dữ liệu.

Để thử tài khoản quản trị, điền `ADMIN_EMAIL` và `ADMIN_PASSWORD` (8–128 ký tự) trong `.env` trước khi chạy seed. Nếu container dev đang chạy, dùng `docker compose up -d dev` để nhận biến mới, rồi chạy lại lệnh seed. Chọn email chưa đăng ký. Chạy lại seed giữ mật khẩu tài khoản hiện hữu và các thay đổi đối với sản phẩm. Cookie của bản production yêu cầu HTTPS khi triển khai lên máy chủ.

### Chạy Next.js bằng Node 24 trên máy

```powershell
Copy-Item .env.example .env
docker compose up -d db
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Mở http://localhost:3000/account. Nếu đổi cổng, tên database hoặc thông tin đăng nhập PostgreSQL, sửa `DATABASE_URL` trong `.env` cho khớp khi chạy Node trực tiếp. Chuỗi kết nối trong Compose dùng hostname `db`. Cấu hình mẫu dành cho phát triển cục bộ.

## Báo cáo nhiệm vụ 4

**Mục tiêu.** Lưu dữ liệu cửa hàng trong PostgreSQL, xác thực người dùng, phân quyền quản trị và cung cấp thông tin đơn hàng cho trang tài khoản.

| Phần | Cài đặt và cách kiểm tra |
| --- | --- |
| Cấu trúc dữ liệu | `prisma/schema.prisma` và migration đầu tiên định nghĩa users, categories, products, orders, order_items, reviews, vouchers và sessions. Chạy `npx prisma studio` sau khi cấu hình kết nối trên máy để xem dữ liệu. |
| Dữ liệu mẫu | 26 ID từ ba danh sách sản phẩm cũ và 7 danh mục. Các ID chương trình khuyến mãi được giữ riêng theo dữ liệu gốc. Tồn kho mẫu mặc định là 30 cho mặt hàng chưa có số lượng. |
| Xác thực | Đăng ký tạo CUSTOMER và phiên trong cùng một thao tác. Mật khẩu dùng scrypt với salt riêng. Cookie HttpOnly chứa token ngẫu nhiên, PostgreSQL lưu bản băm và thời hạn 7 ngày. Đăng xuất thu hồi phiên trong database. |
| Phân quyền | Truy cập trực tiếp `/admin` khi chưa đăng nhập sẽ chuyển đến trang đăng nhập. CUSTOMER nhận HTTP 403. ADMIN đi tiếp tới route do thành viên 1 phát triển. Trong bản nguồn ban đầu chưa có trang admin nên admin sẽ thấy 404 cho tới khi ghép nhánh. |
| Tài khoản | `/account` lấy thông tin từ phiên. Khách sửa tên, số điện thoại, ngày sinh và địa chỉ. Lịch sử lọc theo ID người đang đăng nhập và hiển thị mặt hàng, tổng tiền, trạng thái giao hàng, phương thức và trạng thái thanh toán. |
| Trang nội dung | Các trang giới thiệu, liên hệ, tin tức và chính sách sử dụng nội dung hiện có. Đường dẫn cũ `/chinh-sach-kiem-hang-1` chuyển hướng vĩnh viễn về `/chinh-sach-kiem-hang`. |

### Quy ước để ghép nhánh

| Dữ liệu | Quy ước trong bản này |
| --- | --- |
| Tiền | Số nguyên VND. `Order.total` là số tiền cuối cùng khách phải trả. `OrderItem.unitPrice` và `productName` lưu giá và tên tại thời điểm đặt. |
| Mã đơn | `Order.code` duy nhất. Prisma tự tạo CUID nếu API không truyền mã. Trang chuyển khoản hiển thị chính xác giá trị đã lưu. |
| Phương thức | `COD` hoặc `BANK_TRANSFER`. |
| Thanh toán | `UNPAID` mặc định và `PAID` khi xác nhận nhận tiền. Tạo đơn chuyển khoản vẫn giữ `UNPAID`. |
| Giao hàng | `PENDING` (chờ xác nhận), `SHIPPING` (đang giao), `COMPLETED` (hoàn tất), `CANCELLED` (đã hủy). |
| Voucher | `FIXED` theo VND, `PERCENT` theo %. Có điều kiện giá trị đơn tối thiểu, thời gian bắt đầu, hết hạn và cờ kích hoạt. |

- Thành viên 3 dùng `db` từ `@/lib/db` và `currentUser()` từ `@/lib/auth`. Khi tạo đơn đã đăng nhập, lấy `userId` từ phiên phía server. Đơn khách vãng lai có `userId = null`. API tạo đơn cần tính tiền từ DB rồi tạo đơn và dòng hàng trong một transaction. Màn hình chi tiết mẫu còn dùng ID riêng `sp-hao-hao` cho cả gói và thùng. Khi nối checkout, thành viên 3 cần ánh xạ từng quy cách sang đúng sản phẩm và giá trong DB.
- Thành viên 1 có thể gọi `GET /api/auth/session` để hiện menu tài khoản. API ghi dữ liệu quản trị cần kiểm tra `(await currentUser())?.role === "ADMIN"` ngay tại handler. Lớp bảo vệ `src/proxy.ts` áp dụng cho đường dẫn giao diện `/admin/*`.
- Thành viên 2 có thể dùng model `Review` và `Voucher` cho API. Giao diện dùng mock có thể chuyển lần lượt sang API khi các nhánh hoàn thành.
- Để ghép vào repository đã có thay đổi của các thành viên khác, áp dụng tệp patch đi kèm trên nhánh cá nhân rồi tạo Pull Request. ZIP chứa bản dự án đầy đủ để chạy thử độc lập.

### Áp dụng phần thay đổi trên nhánh cá nhân

Tệp `nhiem-vu-4.patch` nằm cạnh thư mục mã nguồn trong ZIP. Trong repo của nhóm, chuyển sang nhánh cá nhân và chỉ định đường dẫn thật đến patch:

```powershell
git apply --check "C:/Downloads/nhiem-vu-4.patch"
git apply "C:/Downloads/nhiem-vu-4.patch"
git status --short
```

Nếu kiểm tra báo khác phiên bản, đối chiếu các file được báo với bản đầy đủ trong ZIP trước khi ghép. Bản nguồn gốc có `tree.txt`; bản đã chỉnh bỏ file này.

### Kết quả kiểm tra

Đã build Next.js ở chế độ production, kiểm tra TypeScript, chạy migration trên PostgreSQL 16 và đối chiếu cấu trúc thực tế với Prisma. Chạy seed hai lần vẫn có 26 sản phẩm. Trên trình duyệt, đã thử đăng ký, lưu hồ sơ, đăng xuất, đăng nhập sai mật khẩu, đăng nhập quản trị, kiểm tra quyền truy cập và lịch sử đơn thuộc hai người dùng với cả hai phương thức thanh toán. Các đơn kiểm thử nằm trong database tạm.

ESLint của phần nhiệm vụ 4 chạy thành công. Lint toàn repo còn lỗi có sẵn tại `src/context/CartContext.tsx` dòng 35, thuộc phần giỏ hàng. Môi trường kiểm tra chạy Node và PostgreSQL trực tiếp. Cần chạy thử Docker Compose trên máy có Docker Desktop.
