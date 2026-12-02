# Entity dư thừa

Layer `entities` trong Feature-Sliced Design là một trong những layer thấp hơn, chủ yếu dành cho business logic. Điều đó khiến nó có thể được truy cập rộng rãi — mọi layer ngoại trừ `shared` đều có thể truy cập nó. Tuy nhiên, tính chất toàn cục này đồng nghĩa với việc các thay đổi trong `entities` có thể gây ảnh hưởng trên diện rộng, đòi hỏi thiết kế cẩn thận để tránh những lần refactor tốn kém.

Entity dư thừa có thể dẫn đến sự mơ hồ (code nào thuộc về layer này), sự liên kết chặt giữa các module (coupling), và những tình huống khó xử liên tục khi import (code nằm rải rác giữa các entity anh em).

## Cách giữ cho layer `entities` gọn gàng \{#how-to-keep-entities-layer-clean}

### 0. Cân nhắc không dùng layer `entities` \{#0-consider-having-no-entities-layer}

Bạn có thể nghĩ rằng ứng dụng của mình sẽ không còn là Feature-Sliced nếu không có layer này, nhưng việc ứng dụng không có layer `entities` là hoàn toàn bình thường. Nó không phá vỡ FSD theo bất kỳ cách nào, ngược lại, nó giúp đơn giản hóa kiến trúc và giữ layer `entities` sẵn sàng cho việc mở rộng trong tương lai. Ví dụ, nếu ứng dụng của bạn hoạt động như một thin client, nhiều khả năng nó không cần layer `entities`.

**Thick client và thin client là gì?:** Sự phân biệt _thick_ và _thin client_ đề cập đến cách ứng dụng xử lý dữ liệu:

- _Thin_ client dựa vào backend cho phần lớn việc xử lý dữ liệu. Business logic phía client là tối thiểu và chỉ bao gồm việc trao đổi dữ liệu với backend.
- _Thick_ client xử lý một lượng đáng kể business logic phía client, khiến chúng phù hợp để có layer `entities`.

Hãy nhớ rằng cách phân loại này không hoàn toàn nhị phân, và các phần khác nhau của cùng một ứng dụng có thể hoạt động như một client "thick" hoặc "thin".

### 1. Tránh chia slice phòng trước \{#1-avoid-preemptive-slicing}

Khác với các phiên bản trước, FSD 2.1 khuyến khích trì hoãn việc phân tách slice thay vì chia trước, và cách tiếp cận này cũng áp dụng cho layer `entities`. Ban đầu, bạn có thể đặt toàn bộ code vào segment `model` của page (widget, feature), rồi cân nhắc refactor sau, khi các yêu cầu business đã ổn định.

Hãy nhớ: bạn chuyển code vào layer `entities` càng muộn thì những lần refactor tiềm năng càng ít rủi ro — code trong Entities có thể ảnh hưởng đến chức năng của bất kỳ slice nào ở các layer cao hơn.

### 2. Tránh các entity không cần thiết \{#2-avoid-unnecessary-entities}

Đừng tạo entity cho mọi phần business logic. Thay vào đó, hãy tận dụng các type từ `shared/api` và đặt logic vào segment `model` của slice hiện tại. Với business logic có thể tái sử dụng, hãy dùng segment `model` bên trong một entity slice, đồng thời giữ các định nghĩa dữ liệu trong `shared/api`:

- entities
  - order
    - index.ts
    - model
      - apply-discount.ts Business logic sử dụng OrderDto từ shared/api
- shared
  - api
    - index.ts
    - endpoints
      - order.ts
### 3. Loại các thao tác CRUD ra khỏi Entities \{#3-exclude-crud-operations-from-entities}

Các thao tác CRUD, dù cần thiết, thường chứa boilerplate code mà không có business logic đáng kể. Đưa chúng vào layer `entities` có thể làm layer này lộn xộn và che khuất những code có ý nghĩa. Thay vào đó, hãy đặt các thao tác CRUD vào `shared/api`:

- shared
  - api
    - client.ts
    - index.ts
    - endpoints
      - order.ts Chứa tất cả các thao tác CRUD liên quan đến order
      - products.ts
      - cart.ts
Với các thao tác CRUD phức tạp (ví dụ: atomic update, rollback hoặc transaction), hãy đánh giá xem layer `entities` có phù hợp hay không, nhưng hãy sử dụng nó một cách thận trọng.

### 4. Lưu dữ liệu xác thực trong `shared` \{#4-store-authentication-data-in-shared}

Ưu tiên dùng layer `shared` thay vì tạo entity `user` cho dữ liệu xác thực, chẳng hạn như token hoặc user DTO được trả về từ backend. Những dữ liệu này phụ thuộc vào ngữ cảnh và khó có khả năng được tái sử dụng ngoài phạm vi xác thực:

- Các response xác thực (ví dụ: token hoặc DTO) thường thiếu các field cần thiết để tái sử dụng rộng rãi hơn hoặc thay đổi theo ngữ cảnh (ví dụ: user profile riêng tư và công khai).
- Dùng entity cho dữ liệu xác thực có thể dẫn đến import giữa các layer (ví dụ: `entities` vào `shared`) hoặc phải dùng ký hiệu `@x`, làm kiến trúc trở nên phức tạp.

Thay vào đó, hãy lưu dữ liệu liên quan đến xác thực trong `shared/auth` hoặc `shared/api`:

- shared
  - auth
    - use-auth.ts thông tin user đã xác thực hoặc token
    - index.ts
  - api
    - client.ts
    - index.ts
    - endpoints
      - order.ts
Để biết thêm chi tiết về cách triển khai xác thực, xem [hướng dẫn Authentication](/vi/docs/guides/examples/auth).

### 5. Giảm thiểu cross-import \{#5-minimize-cross-imports}

FSD cho phép cross-import thông qua ký hiệu `@x`, nhưng chúng có thể gây ra các vấn đề kỹ thuật như circular dependency. Để tránh điều này, hãy thiết kế các entity trong những business context cô lập để loại bỏ nhu cầu cross-import:

Business context không cô lập (Nên tránh):

- entities
  - order
    - @x/
    - model/
  - order-item
    - @x/
    - model/
  - order-customer-info
    - @x/
    - model/
Business context cô lập (Nên dùng):

- entities
  - order-info
    - index.ts
    - model
      - order-info.ts
Một context cô lập đóng gói toàn bộ logic liên quan (ví dụ: order item và thông tin khách hàng) trong một module duy nhất, giúp giảm độ phức tạp và ngăn các thay đổi từ bên ngoài vào phần logic có liên kết chặt chẽ (tightly coupled).
