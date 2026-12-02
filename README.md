# XSMB Statistics

Ứng dụng React Native + Expo, giao diện tối, lưu dữ liệu cục bộ bằng AsyncStorage.

## Chức năng hiện có
- Tạo nhiều nhóm điều kiện, tự đặt tên.
- Mỗi nhóm chứa nhiều số từ 00 đến 99.
- Tự chuẩn hóa số đơn thành hai chữ số (7 thành 07).
- Tùy chỉnh giá trị ban đầu cho từng nhóm.
- Nhập 2 số cuối giải đặc biệt tại một ô.
- Nếu số nhập nằm trong nhóm: bộ đếm nhóm đó về 0.
- Nếu không nằm trong nhóm: bộ đếm nhóm đó tăng 1.
- Một số có thể khớp nhiều nhóm cùng lúc.
- Lưu lịch sử kết quả, ngày giờ và các nhóm khớp.
- Hoàn tác lần nhập gần nhất.
- Sửa/xóa nhóm điều kiện.
- Dữ liệu tự lưu trên thiết bị.

## Chạy thử
Cần cài Node.js LTS và Expo CLI (dùng npx).

```bash
npm install
npx expo start
```

Quét QR bằng Expo Go trên điện thoại, hoặc chạy:
```bash
npx expo start --android
npx expo start --ios
```

## Tạo bản cài đặt Android (APK)
Cài EAS CLI và đăng nhập Expo:
```bash
npm install -g eas-cli
eas login
eas build:configure
```

Tạo file `eas.json` với nội dung:
```json
{
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      }
    }
  }
}
```

Sau đó chạy:
```bash
eas build --platform android --profile preview
```
EAS sẽ tạo APK để tải về. iOS cần tài khoản Apple Developer và build/signing tương ứng.

## Ghi chú
Đây là bản mã nguồn khởi đầu 1.0. Dữ liệu lưu trên chính thiết bị, không tự đồng bộ giữa Android và iPhone.
