# Sổ quản trò Dark Wolf

[English](README.md) · Tiếng Việt

Web app cho quản trò Ma Sói, dùng trên điện thoại: chọn bộ bài, gọi từng lượt trong đêm, bỏ phiếu ban ngày, chấm điểm qua nhiều ván.

Trang tĩnh, không cần build, không có máy chủ. Dữ liệu nằm trong trình duyệt của máy đang dùng. Có tiếng Việt và tiếng Anh.

## Chạy

```sh
python3 -m http.server 8000
```

Mở http://localhost:8000. Muốn mở bằng điện thoại thì dùng địa chỉ IP của máy tính trong cùng mạng Wi‑Fi. Mở thẳng `index.html` cũng được.

### Đưa lên GitHub Pages

1. Đẩy các file lên repo, **trừ `rules.txt`** (bản chép sách luật của nhà sản xuất, đã có trong `.gitignore`).
2. Vào **Settings → Pages**, chọn nhánh chứa `index.html`.

## Cách dùng

1. **Người chơi:** tạo hoặc chọn phòng (bắt buộc, để ván nào cũng được tính điểm), rồi nhập tên theo đúng chỗ ngồi hoặc dán cả danh sách.
2. **Chọn lá:** chạm những lá muốn chơi, hoặc lấy bộ lưu sẵn. Đặt khoảng tổng điểm (mặc định đúng 0).
3. **Bộ bài:** app ghép bộ sát khoảng điểm. Có thể thay từng lá, xin bộ khác hoặc chỉnh tay.
4. **Chia bài:** chia bài thật, hoặc để app chia và chuyền máy cho từng người xem.
5. **Đêm:** đọc câu hô, chạm người được chọn. App tự sang lượt khi không còn gì phải đọc.
6. **Ngày:** công bố, thảo luận, bỏ phiếu, phản biện 1 phút, treo cổ hoặc tha.
7. **Kết thúc:** app đề xuất phe thắng, quản trò chốt.

| Nút | Tác dụng |
|---|---|
| Lùi | Xem hoặc sửa lượt trước trong đêm, không xóa gì |
| Hoàn tác | Hủy thao tác vừa làm |
| Che vai | Giấu vai khi có người nhìn vào máy |
| Sổ tay | Sửa lá, xem nhật ký, đổi thứ tự gọi và quy ước |
| Thoát | Bỏ ván, không tính điểm |
| EN / VI | Đổi ngôn ngữ (trong ván nút này ở Sổ tay) |

## Phòng và điểm

- Phe Dân hoặc Sói thắng: mỗi người trong phe **+1**, kể cả người đã chết.
- Phe thứ 3 thắng: **+2**. Cặp đôi khác phe cùng Cupid tính là phe thứ 3.
- Điểm mỗi phe chỉnh được trong màn Phòng.
- Xếp hạng theo **điểm trung bình mỗi ván**. Chưa đủ 5 ván thì xếp cuối.
- Lưu lại diễn biến từng đêm để xem lại.

**Giữ dữ liệu:** xóa dữ liệu trình duyệt là mất điểm, và máy khác không thấy. Hãy dùng **Sao lưu và khôi phục** trong màn Phòng. Đổi địa chỉ truy cập (ví dụ từ localhost sang GitHub Pages) cũng cần sao lưu rồi khôi phục.

## Luật của bàn

Đây là các mặc định. Phần lớn đổi được trong **Quy ước**.

- Tiên Tri soi ra **Tốt** hoặc **Xấu**. Xấu là lá có thể chủ động giết người trong đêm.
- Phù Thủy hết bình cứu thì không được báo ai bị cắn; hết bình độc thì soi ra Tốt.
- Thợ Săn ghim một người mỗi đêm. Thợ Săn chết đêm đó hoặc hôm sau thì người bị ghim chết theo.
- Bảo Vệ được tự che, nhưng không che một người hai đêm liền.
- Kẻ Bị Nguyền chơi phe Dân tới khi bị cắn, nhưng được tính là một Sói khi ghép bộ.
- Cặp đôi khác phe và Cupid là một phe riêng.
- Đàn Sói có Sói Đầu Đàn được cắn tối đa hai người ngồi kề nhau.
- Hai tù nhân ra hiệu cho nhau trong im lặng. Quản Ngục có thể đưa vũ khí cho một người, người đó tự quyết giết hay không; người kia không biết có vũ khí hay không.
- Người bị Nguyệt Nữ khóa được quản trò báo.

## Nguồn đối chiếu luật: Ultimate Werewolf

Dark Wolf (The Kas) có vẻ dựa trên **Ultimate Werewolf** của Bézier Games (tên lá và điểm trùng nhau; đây là suy đoán). Khi sách của bàn không ghi rõ thì tra:

- [Ultimate Edition rulebook](https://rulespal.com/ultimate-werewolf-ultimate-edition/rulebook) (bản chép lại của bên thứ ba)
- [Trang của nhà phát hành](https://beziergames.com/pages/rules) (lúc tra ngày 23/12/2026 không mở được)

| Điểm luật | Theo nguồn | App đang làm |
|---|---|---|
| Kẻ Bị Nguyền trước khi bị cắn | Phe Dân, Tiên Tri thấy Dân | Giống |
| Thợ Săn | Chết thì chọn một người chết theo | Khác (luật của bàn): ghim mỗi đêm |
| Bảo Vệ chặn đòn ban đêm | Người được che không chết đêm đó; không nói riêng về phát bắn của Thợ Săn | Người bị Thợ Săn ghim vẫn chết dù được che |
| Bảo Vệ chọn một người hai đêm liền | Không được | Giống |
| Bảo Vệ tự che mình | Không ghi cấm | Được, miễn đêm trước chưa tự che |
| Phù Thủy biết ai bị cắn sau khi đã cứu | Không quy định rõ | Hết bình cứu thì không báo nữa |
| Kẻ Bị Nguyền khi đếm Sói lúc ghép bộ | Không quy định | Tính là một Sói |
| Người bị Nguyệt Nữ khóa có được báo không | Không có lá này | Có, app nhắc quản trò |
| Già Làng, Người Cứng Cỏi có được báo khi bị cắn không | Không quy định rõ | Mặc định không (bật được) |
| Trước khi treo cổ | Chưa đối chiếu | Phản biện 1 phút rồi vote lần cuối |
| Cặp đôi khác phe | Phe riêng, thắng khi là hai người sống cuối cùng | Thêm Cupid vào phe đó (luật của bàn) |

Các quy ước khác của bàn (soi Tốt / Xấu, Phù Thủy hết bình độc, điểm phòng...) không lấy từ nguồn này.

## Mã nguồn

| File | Nội dung |
|---|---|
| `engine.js` | Luật: lá bài, ghép bộ, xử lý đêm và ngày, xét thắng. Không đụng DOM |
| `rooms.js` | Chấm điểm, bảng xếp hạng, lưu và sao lưu phòng |
| `app.js` | Giao diện |
| `index.html`, `style.css` | Khung trang và kiểu dáng |
| `test/` | Kiểm thử cho `engine.js` và `rooms.js` |

Kiểm thử (cần Node.js):

```sh
node --test test/*.test.js
```

**Ngôn ngữ:** chữ tiếng Anh nằm cạnh chữ tiếng Việt trong `L('…', '…')` ở `app.js` và `engine.js`, cùng khối "Tiếng Anh" cuối `engine.js`. Phe thắng luôn được lưu bằng tiếng Việt để tính điểm không phụ thuộc ngôn ngữ.

## Giấy phép

Mã nguồn theo giấy phép [MIT](LICENSE). Đây là công cụ không chính thức: trò chơi Dark Wolf, luật và nội dung lá bài thuộc về nhà sản xuất (The Kas), giấy phép này không áp dụng cho các phần đó.
