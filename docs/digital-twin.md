# TruongHA · Căn hộ 3D (Digital Twin)

Mô hình 3D của căn hộ demo, dựng bằng Three.js và nhúng thẳng vào Home Assistant dưới dạng **custom panel**.
Trạng thái thiết bị trong mô hình luôn khớp với Home Assistant, và bấm trên mô hình sẽ điều khiển thiết bị thật (hoặc thiết bị giả lập).

## Chạy

1. `docker compose up -d`, mở `http://localhost:8123` và đăng nhập (`truongha` / `truongha123`).
2. Chọn **Căn hộ 3D** ở thanh bên, hoặc bấm **Xem căn hộ 3D** trên dashboard TruongHA, hoặc mở thẳng
   `http://localhost:8123/digital-twin`.
3. Kéo để xoay, cuộn để phóng to. Chạm thiết bị trong mô hình để bật/tắt, rê chuột để xem tên và trạng thái,
   chạm sàn hoặc nhãn phòng để camera lướt tới phòng đó, nút **Toàn cảnh** để quay lại. Khi không ai thao tác,
   mô hình tự xoay chậm (tắt bằng nút **Tự xoay**). Cột bên phải liệt kê thiết bị theo phòng; rê lên một dòng
   thì thiết bị đó sáng lên trong mô hình.

Không cần tạo hay dán token: panel dùng luôn phiên đăng nhập của Home Assistant.

## Cấu trúc

| File | Vai trò |
|---|---|
| `build/<nhà>/packages/core/generated/digital_twin_panel.yaml` | Đăng ký panel `/digital-twin` ở thanh bên và truyền cấu hình cho nó; sinh bằng `python tools/build.py`, không sửa tay |
| `sites/<nhà>/site.yaml` | Sàn của từng khu (`twin: {floor, rects}` của khu vực) và vị trí thiết bị (`twin: {x, z, y, wall, w}`) |
| `core/www/digital-twin/truongha-digital-twin.js` | Web component `truongha-digital-twin`: cột bên phải, cập nhật trạng thái, gọi dịch vụ |
| `core/www/digital-twin/twin-scene.js` | Renderer, camera, ngày/đêm theo giờ kịch bản, chọn/rê chuột, nhãn phòng, camera lướt |
| `sites/<nhà>/model.glb` | Mô hình 3D của nhà (mục `model:` trong hồ sơ); build chép vào `www/digital-twin/models/` |
| `core/www/digital-twin/twin-plan.js` | Mặt bằng minh họa của căn demo: tường, cửa, cửa sổ, nội thất, ban công (viết tay) |
| `core/www/digital-twin/twin-build.js` | Dựng sàn, tường, nội thất của căn demo hoặc sàn từng khu; texture sàn vẽ bằng canvas |
| `core/www/digital-twin/twin-devices.js` | Hình và chuyển động của từng loại thiết bị |
| `core/www/digital-twin/twin-text.js` | Dịch trạng thái sang tiếng Việt, icon, lệnh và nhãn nút theo loại thiết bị |
| `core/www/digital-twin/twin-style.js` | CSS của panel |
| `core/www/digital-twin/vendor/` | Three.js 0.170 đóng gói sẵn (giấy phép MIT, có `GLTFLoader` cho file `.glb`), để chạy khi không có internet |

Mọi thiết bị trong hồ sơ nhà đều có mặt ở cột bên phải. Muốn thiết bị có hình trong mô hình, thêm vị trí
`twin: {x, z}` (thiết bị gắn tường thì thêm `wall` và `w`, xem sites/README.md), chạy
`python tools/build.py --site <nhà>`, rồi khởi động lại Home Assistant. Hình được chọn theo loại thiết bị và icon:
đèn trần, đèn ngủ (`mdi:lamp`), dải LED (`mdi:led-strip-variant`), rèm, điều hòa, TV, cửa chính + khóa,
ấm siêu tốc, nồi cơm, bình nóng lạnh, còi báo động, đầu báo khói, cảm biến gas, cảm biến chuyển động.
Cảm biến cửa điều khiển cánh cửa của khóa cùng khu vực. Nhiệt độ, độ ẩm hiện trên nhãn phòng.

## Mô hình 3D của từng nhà

Căn hộ 3D vẽ mặt bằng theo một trong ba cách:

| Nhà | Mặt bằng |
|---|---|
| Căn demo (`site.demo: true`) | Mặt bằng minh họa viết tay trong `twin-plan.js` |
| Có mục `model:` | Mô hình `.glb` của nhà; sàn từng khu trong hồ sơ chỉ còn để chạm vào phòng |
| Không có `model:` | Chỉ sàn từng khu (`twin.rects`) |

Đưa mô hình của một nhà vào:

1. Dựng nhà bằng Blender, SketchUp, Sweet Home 3D… rồi xuất **glTF nhị phân (`.glb`)**, đơn vị **mét**, trục y hướng
   lên. Nên để tường thấp (khoảng 1,2 m, kiểu nhà búp bê) hoặc bỏ trần để nhìn được vào trong.
2. Chép file vào thư mục hồ sơ, ví dụ `sites/kh-0012/model.glb`, và khai báo trong `site.yaml`:

   ```yaml
   model:
     file: model.glb
     position: [0, 0, 0]   # dịch mô hình (mét) để khớp với tọa độ của khu vực và thiết bị
     rotation: 0           # xoay quanh trục đứng (độ)
     scale: 1
   ```

3. Build (`python tools/build.py --site kh-0012`), khởi động lại Home Assistant, mở **Căn hộ 3D**.
4. **Lấy vị trí thiết bị:** bấm **Lấy tọa độ** (chỉ hiện với quản trị viên, không có ở căn demo), chạm vào sàn hoặc
   tường của mô hình chỗ đặt thiết bị. Panel hiện đoạn `twin: {x: …, z: …}` (chạm vào tường thì có thêm
   `wall: n|s|e|w`); bấm **Chép** rồi dán vào thiết bị trong `site.yaml`. Khai báo `twin.rects` của từng khu
   cũng lấy tọa độ góc phòng theo cách này. Build lại để thấy thiết bị trên mô hình.

Hiệu ứng thiết bị (đèn sáng, rèm, điều hòa, cửa, khói…) vẫn do panel vẽ đè lên mô hình. File `.glb` trong `sites/`
lưu bằng Git LFS (`.gitattributes`). Mẫu: `sites/example/` (mô hình sinh bằng `sites/example/make_model.py`).

Khi sửa bất kỳ file JS nào, build lại (`python tools/build.py --site <nhà>`) rồi khởi động lại Home Assistant: số `?v=` trong
`module_url` là mã băm nội dung các file JS, nên trình duyệt tải bản mới (các module con dùng cùng số đó).

## Phạm vi

- Căn demo: mặt bằng **minh họa** 2 phòng ngủ khoảng 12 × 9 m: phòng khách liền bếp, ban công, phòng master,
  phòng bé, nhà tắm, hành lang, cửa chính. Đây không phải bản vẽ kiến trúc. Nhà khách dùng mô hình `.glb` của nhà. Sơ đồ 2D ở tab Tổng quan sinh từ cùng sàn
  (`twin.rects`) và vị trí thiết bị, nên hai sơ đồ luôn khớp nhau.
- Trời, nắng, ánh sáng chung đổi theo `sensor.home_clock` (giờ kịch bản trong demo, giờ thật ở nhà khách), nên
  khi bấm các cảnh demo khách thấy ngày và đêm trôi qua trên mô hình.
- Cảnh báo khói, gas, còi báo động: viền đỏ nhấp nháy quanh mô hình và dòng cảnh báo ở góc trên.
- Đồng bộ trạng thái qua đối tượng `hass` mà Home Assistant truyền cho panel (cập nhật tức thì khi có thay đổi).
- Điều khiển: đèn, TV, ấm siêu tốc, nồi cơm, bình nóng lạnh bật/tắt; rèm mở/đóng; khóa cửa khóa/mở; điều hòa
  bật/tắt. Cảm biến và còi báo động chỉ hiển thị.
- Tình trạng căn hộ: giờ, chế độ nhà, an ninh, công suất.
- Giao diện chỉ dùng **trạng thái đã được Home Assistant xác nhận**, không tự đổi trước khi lệnh chạy xong.
- Lệnh không thực hiện được thì hiện thông báo lỗi ngay trên panel.

## An toàn

- **Mở khóa cửa phải bấm hai lần** (lần hai trong vòng 4 giây). Khóa cửa thì bấm một lần.
- Panel chỉ chạy bên trong Home Assistant đã đăng nhập; không có token nào nằm trong mã nguồn hay bộ nhớ trình duyệt.
- Chỉ dùng trong mạng nội bộ tin cậy. Không mở cổng 8123 ra internet.

## Bước tiếp theo

1. Lớp màu nhiệt độ theo phòng.
2. Kiểm tra căn hộ 3D trong `tools/test_scenes.py` (hiện test chỉ kiểm tra trạng thái và thông báo).
