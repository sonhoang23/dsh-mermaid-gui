<p align="center">
  <img src="src/assets/icon.svg" width="80" height="80" alt="Logo DSH Mermaid Studio">
</p>
<h1 align="center">DSH Mermaid Studio</h1>
<p align="center"><strong>Plugin tạo và chỉnh sửa biểu đồ Mermaid trực tiếp trong DeepSeek Harness (DSH)</strong></p>
<p align="center">Tạo biểu đồ, chỉnh sửa trực quan và quản lý sơ đồ ngay trong workspace của DSH.</p>
<p align="center"><a href="README.md">English</a> · <strong>Tiếng Việt</strong></p>

[Giới thiệu](#giới-thiệu) · [Tích hợp DSH](#tích-hợp-dsh) · [Tính năng](#tính-năng) · [Biểu đồ](#các-loại-biểu-đồ) · [Cài đặt](#cài-đặt) · [Sử dụng](#sử-dụng-nhanh) · [Tài liệu](#tài-liệu)

> **Plugin thử nghiệm:** cài từ mã nguồn, chưa công bố bản ổn định hoặc phân phối trên Plugin Market. CI kiểm tra tự động trên Chromium desktop và chế độ giả lập cảm ứng; chưa nghiệm thu đầy đủ trên DSH và thiết bị di động thực tế.

## Giới thiệu

DSH Mermaid Studio là plugin dành cho **DeepSeek Harness**, giúp người dùng tạo, chỉnh sửa và quản lý biểu đồ mà không cần rời môi trường làm việc. Mã Mermaid vẫn là nguồn dữ liệu chính và có thể chỉnh sửa, xuất hoặc dùng lại.

Bản chạy độc lập trên trình duyệt chủ yếu phục vụ phát triển và kiểm thử.

## Tích hợp DSH

| Vị trí | Chức năng |
| --- | --- |
| Sidebar phải của DSH | Tạo, chỉnh sửa, xem trước, nhập/xuất biểu đồ; không cần Better Sidebar. |
| Files (Better Sidebar tùy chọn) | Mở và lưu lại tệp `.mmd`, `.mermaid`, có kiểm tra phiên bản. |
| Tệp Markdown (Better Sidebar tùy chọn) | Chọn và chỉnh sửa một khối mã Mermaid được hỗ trợ. |
| Workspace Mermaid Studio | Duyệt thư mục, mở, tạo mới hoặc Save As. |

```mermaid
flowchart LR
  D["DeepSeek Harness (DSH)"] --> S["Plugin Mermaid Studio"]
  S --> E["Trực quan / Mã nguồn / Xem trước"]
  S --> B["Better Sidebar (tùy chọn)"]
  B --> F["Tệp Mermaid"]
  B --> M["Tệp Markdown"]
```

*Sơ đồ minh họa tích hợp, không phải ảnh giao diện.* Xem ảnh kiểm thử trình duyệt trong artifact `browser-smoke` của [CI](https://github.com/sonhoang23/dsh-mermaid-studio/actions/workflows/ci.yml) khi artifact còn hiệu lực.

## Tính năng

**Style Studio:** chọn theme, look, tám bảng màu, font và đường nối Flowchart; xem trước rồi Apply. Style lưu trong comment của tệp Mermaid và áp dụng khi xuất SVG/PNG. Canvas Flowchart ở chế độ Trực quan cũng đổi màu và font; Preview mặc định giữ bố cục Studio, có tùy chọn Mermaid tự bố trí; SVG/PNG theo bố cục đang chọn. Mermaid bên ngoài bỏ qua metadata Studio; mức hỗ trợ tùy loại biểu đồ.

| Tính năng | Mô tả |
| --- | --- |
| Flowchart trực quan | Kéo thả, 13 hình dạng, kết nối, định dạng, nhóm node, minimap và bố cục tự động. |
| 28 nhóm biểu đồ | Các trình chỉnh sửa có cấu trúc, mẫu và thao tác nhanh trong phạm vi cú pháp hỗ trợ. |
| Visual / Source / Split / Preview | Chỉnh sửa trực quan hoặc bằng mã Mermaid, xem trước cục bộ. |
| Bảo toàn mã nguồn | Kiểm tra trước khi áp dụng, giữ cú pháp chưa hỗ trợ ở chế độ Source, undo/redo và chẩn đoán. |
| Duyệt và chuyển đổi | So sánh thay đổi; chuyển Flowchart ↔ Mindmap tương thích với báo cáo thông tin bị mất. |
| Workspace | Lưu có kiểm tra phiên bản, xử lý xung đột, Save As, Markdown, lưu vị trí flowchart vào chính tệp. |
| Nhập/xuất | Mermaid, Markdown, SVG đã xử lý an toàn, PNG, clipboard, JSON bố cục, phục hồi bản nháp. |
| Giao diện thích ứng | Bố cục thu gọn, thao tác cảm ứng, tìm lệnh, ngôn ngữ giao diện chính Anh/Việt và theme. |

## Các loại biểu đồ

| Nhu cầu | Loại biểu đồ |
| --- | --- |
| Quy trình, tư duy | Flowchart, Mindmap, State, Swimlane, Ishikawa |
| Phần mềm, hệ thống | Sequence, Class, ER, Architecture, Block, C4, Requirement, Event modeling |
| Kế hoạch, hành trình | Gantt, Kanban, Journey, Timeline, Wardley |
| Dữ liệu | Pie, XY, Radar, Sankey, Quadrant, Treemap, Venn |
| Kỹ thuật | Git graph, Packet, Railroad |

Sáu nhóm Wardley, Venn, Ishikawa, Event modeling, Railroad và Swimlane có trình chỉnh sửa thử nghiệm với cú pháp giới hạn. Không phải mọi cú pháp Mermaid đều chỉnh sửa trực quan được. Xem [ma trận hỗ trợ chi tiết](docs/CAPABILITIES.md) và [ví dụ biểu đồ](README.md#supported-diagrams).

## Cài đặt

Yêu cầu DSH `>=0.2.2-0 <0.3.0` (web profile), Node.js từ 24.9 và pnpm. Tích hợp workspace cần Better Sidebar 0.32.1 tùy chọn, với DSH 0.2.2-rc.2+ trong dòng 0.2.2.

```sh
git clone https://github.com/sonhoang23/dsh-mermaid-studio.git
cd dsh-mermaid-studio
pnpm install --frozen-lockfile
pnpm check
```

Chỉ khi kiểm tra thành công:

```sh
dsh plugin --profile web add .
dsh plugin --profile web install
```

Khởi động lại DSH web, tải lại trình duyệt (Ctrl+F5), mở tab **Mermaid Studio** tại sidebar phải.

Nếu đã clone repo tên cũ, cập nhật remote thay vì clone lại:

```sh
git remote set-url origin https://github.com/sonhoang23/dsh-mermaid-studio.git
git status -sb
git pull --ff-only origin main
pnpm install --frozen-lockfile
pnpm check
```

Sau đó thực hiện bước cài và khởi động lại phía trên. Giữ nguyên thay đổi local. Package và ID đăng ký DSH vẫn là `dsh-mermaid-gui` để tương thích; không cài thêm một plugin mới trùng chức năng.

## Sử dụng nhanh

| Muốn làm gì? | Thao tác |
| --- | --- |
| Tạo biểu đồ | Mở tab Mermaid Studio → New / Templates. |
| Chỉnh sửa flowchart | Nhấn +, kéo node, chọn node để sửa/kết nối hoặc chọn dây để chèn/sửa/xóa. |
| Sửa mã Mermaid | Source hoặc Split; xem kết quả ở Preview. |
| Xem trước khi chỉnh sửa form | Diagram preview → Back to editor; giữ nguyên nội dung chưa Apply. |
| Mở tệp workspace | Với Better Sidebar, mở tệp trong Files hoặc More → Open from Workspace. |
| Sửa biểu đồ Markdown | Files → Edit Mermaid blocks → chọn khối → Save. |
| Lưu vị trí node | Kéo node trong flowchart workspace → Save; mở lại cùng tệp để khôi phục bố cục Studio. |
| Xuất biểu đồ | More → chọn định dạng hoặc sao chép mã. |

**Phím tắt:** N thêm node, C kết nối, F vừa khung, Enter sửa node, Ctrl/Cmd+Enter thêm node tiếp theo, Ctrl/Cmd+K tìm lệnh, Ctrl/Cmd+S lưu tệp workspace đã mở.

Không tự động ghi đè hoặc lưu tệp. Khi xung đột, so sánh bản trên đĩa hoặc xuất bản nháp trước khi tải lại. Preview Mermaid chính thức vẫn tự tính bố cục; biểu đồ độc lập và Markdown sử dụng nhập/xuất JSON bố cục thủ công.

## Tài liệu

- [Cài đặt và tích hợp DSH](docs/DSH_INTEGRATION.md)
- [Ma trận hỗ trợ biểu đồ](docs/CAPABILITIES.md)
- [Danh sách kiểm thử nghiệm thu](docs/ACCEPTANCE.md)
- [Phân phối và kiểm tra gói cài](docs/DISTRIBUTION.md) · [Tiến độ hoàn thiện và phát hành](docs/RELEASE_READINESS.md)
- [Roadmap](docs/ROADMAP.md) · [Tiến độ](docs/PROGRESS.md) · [Changelog](CHANGELOG.md)
- [Nhận diện sản phẩm và ảnh demo](docs/PRODUCT_IDENTITY.md)
- [Hướng dẫn phát triển](README.md#development-and-roadmap)

Giấy phép [MIT](LICENSE). Tham khảo và tái sử dụng một số thành phần từ [Obsidian Mermaid GUI](https://github.com/noriyuki-lim/obsidian-mermaid-gui); xem [nguồn gốc mã](docs/UPSTREAM.md).

### Advanced Design (Flowchart)
Mở Tools của canvas → Advanced Design để chỉnh kích thước, style riêng node/nhóm/dây nối, tiêu đề, ghi chú, tọa độ và lưới. Chọn node để resize, chọn dây nối để kéo điểm gấp khúc. Preview Studio và SVG/PNG đọc cùng bố cục. Thử mẫu **Workflow design** trong Templates. Mermaid bên ngoài bỏ qua metadata riêng; chưa tích hợp ELK, tự tránh vật cản chỉ tìm trong số tuyến vuông góc giới hạn.

### Cổng kết nối
Flowchart mặc định có 4 cổng hai chiều. Kéo hoặc chạm hai cổng để nối; chọn dây để đổi đầu nối. Advanced Design → Node → Connection ports chọn 2/4/8; cổng đang có dây vẫn hiển thị khi giảm số lượng. Chế độ 8 thêm bốn điểm trên/dưới, chiếu theo viền hình. Tọa độ cổng lưu trong comment Mermaid và dùng cho Preview/Export Studio; Mermaid tiêu chuẩn bỏ qua phần này. Nghiệm thu DSH/thiết bị thật là bước riêng.

### Nhóm và nhóm lồng nhau
Trong Groups, chọn node và nhóm đích, dùng **Add selected nodes to group** để thêm trực tiếp. **Create group with selected nodes** mặc định tạo nhóm gốc; **Create child group** tạo nhóm con rõ ràng. Inspector có cây phân cấp và trường Member of. Bật **Drag into groups** nếu muốn kéo đổi thành viên; khi tắt, kéo chỉ đổi vị trí. Thu gọn chỉ ảnh hưởng Visual, không đổi nguồn/Preview/Export. Nhóm rỗng không được hỗ trợ.
