# Thư viện đóng gói sẵn

Đóng gói để trang 3D chạy được khi không có internet (demo tại chỗ khách).

| File | Nguồn | Giấy phép |
|---|---|---|
| `three.module.min.js` | npm `three@0.170.0`, `build/three.module.min.js` (giữ nguyên) | MIT (`LICENSE-three.txt`) |
| `OrbitControls.js` | npm `three@0.170.0`, `examples/jsm/controls/OrbitControls.js`; chỉ đổi `from 'three'` thành `from './three.module.min.js'` | MIT |

| `GLTFLoader.js` | npm `three@0.170.0`, `examples/jsm/loaders/GLTFLoader.js`; đổi `from 'three'` thành `from './three.module.min.js'` và `'../utils/BufferGeometryUtils.js'` thành `'./BufferGeometryUtils.js'` | MIT |
| `BufferGeometryUtils.js` | npm `three@0.170.0`, `examples/jsm/utils/BufferGeometryUtils.js`; đổi `from 'three'` thành `from './three.module.min.js'` | MIT |

Cập nhật: `npm pack three@<phiên bản>`, giải nén, chép lại các file trên và sửa lại dòng import như bảng.
`GLTFLoader` chỉ được nạp khi nhà có mô hình `.glb` (`model:` trong hồ sơ nhà).
