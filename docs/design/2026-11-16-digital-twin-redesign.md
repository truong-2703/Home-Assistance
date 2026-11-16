# Căn hộ 3D: dựng lại theo phong cách mô hình kiến trúc

## Vấn đề

Căn hộ 3D hiện là 4 ô vuông giống hệt nhau, mỗi ô có 2 khối hộp và vài quả cầu làm bóng đèn. Không có
cửa, cửa sổ, nhà tắm, hành lang; chỉ đèn hiện trong cảnh; ánh sáng phẳng; không nhãn, không chuyển động.
Khách không nhận ra đây là một căn hộ, và các cảnh đắt giá của demo (rèm, điều hòa, khói, báo động)
chỉ nằm trong danh sách chữ.

## Hướng giải quyết

Vẫn dựng bằng code Three.js (không cần file mô hình, chạy offline, không thêm thư viện), nhưng:

1. **Mặt bằng 2 phòng ngủ minh họa** khoảng 12 × 9 m: cửa chính → sảnh vào → phòng khách liền bếp,
   hành lang dẫn tới phòng master, phòng bé, nhà tắm; ban công phía phòng khách.
   Tọa độ (mét, x sang phải, z hướng về phía người xem):

   | Khu | Hình chữ nhật [x1, z1, x2, z2] | Sàn |
   |---|---|---|
   | Phòng khách | [-6, -4.5, -0.8, 0.8] | gỗ |
   | Bếp | [-6, 0.8, -2.4, 4.5] | gạch |
   | Hành lang | [-0.8, -0.4, 2.6, 0.8] và [-2.4, 0.8, -0.8, 4.5] | đá |
   | Phòng master | [-0.8, -4.5, 6, -0.4] | gỗ |
   | Phòng bé | [2.6, -0.4, 6, 4.5] | gỗ sáng |
   | Nhà tắm | [-0.8, 0.8, 2.6, 4.5] | gạch nhỏ |

2. **Phong cách mô hình cắt nóc**: tường dày màu kem cao 1,25 m, mặt cắt tường sẫm màu, ô cửa đi, cửa sổ
   kính, cửa kính ban công; sàn có vân gỗ/gạch vẽ bằng canvas; nội thất low-poly riêng từng phòng; bóng đổ
   mềm, tone mapping ACES.
3. **Ngày và đêm theo `input_datetime.scenario_time`**: màu trời, nắng, ánh sáng môi trường chuyển mượt
   khi người trình bày nhảy cảnh.
4. **Mọi thiết bị trong registry đều có mặt**: đèn (trần, đèn ngủ, dải LED), rèm trượt, dàn lạnh có luồng
   gió khi đang làm lạnh, cửa chính xoay theo cảm biến cửa kèm biểu tượng khóa, TV sáng màn hình, ấm siêu
   tốc/nồi cơm/bình nóng lạnh có đèn báo, khói bốc lên, vầng gas, sóng chuyển động, còi báo động nháy đỏ.
   Nhiệt độ/độ ẩm hiện ở nhãn phòng.
5. **Tương tác**: chạm thiết bị để bật/tắt (khóa cửa vẫn xác nhận 2 lần); rê chuột hiện tên + trạng thái;
   chạm sàn phòng hoặc nhãn phòng để camera lướt tới; nút "Toàn cảnh"; tự xoay chậm khi không ai thao tác.
6. **Cột bên phải**: tình trạng căn hộ dạng ô, thiết bị nhóm theo phòng có icon; rê lên một dòng thì thiết
   bị trong 3D sáng lên; chạm tên phòng để camera lướt tới.

## Dữ liệu

- Registry: `areas.<id>.twin` thành `{floor, rects}`; `devices[].twin` chỉ còn vị trí
  `{x, z, y?, wall?, w?, readonly?}` (bỏ `label`, panel dùng `name` dưới tên phòng). Thiết bị không có
  `twin` vẫn hiện ở cột bên phải, chỉ không có hình trong cảnh.
- `generated/digital_twin.yaml`: `areas: [{id, name, floor?, rects?}]`,
  `devices: [{id, name, area, icon?, cls?, x?, z?, y?, wall?, w?, readonly?}]`.
- Tường, cửa, cửa sổ, nội thất là phần trang trí của mặt bằng minh họa: viết tay trong `twin-plan.js`,
  không thuộc registry.

## Module

| File | Vai trò |
|---|---|
| `truongha-digital-twin.js` | Phần tử panel: cột bên phải, đồng bộ `hass`, gọi dịch vụ |
| `twin-scene.js` | Renderer, camera, điều khiển, ngày/đêm, chọn/rê, nhãn, vòng lặp |
| `twin-plan.js` | Dữ liệu mặt bằng: tường + ô cửa, nội thất, ban công |
| `twin-build.js` | Vật liệu, texture canvas, dựng sàn/tường/nội thất |
| `twin-devices.js` | Hình và chuyển động của từng loại thiết bị |
| `twin-text.js` | Chữ tiếng Việt, icon, lệnh theo loại thiết bị |
| `twin-style.js` | CSS |

## Kiểm tra

`tools/generate.py --check`, `tools/check_sim_boundary.py`, `check_config`, yamllint; chạy các cảnh trong
`docs/demo-script.md` (0, 1, 2, 3d, 4a, 4b, 5a, 6a, 6c) và chụp màn hình căn hộ 3D ở mỗi cảnh.
