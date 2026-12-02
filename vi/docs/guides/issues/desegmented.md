# Desegmentation

Desegmentation (còn được gọi là horizontal slicing hay packaging by layer) là một pattern tổ chức code trong đó các file được nhóm theo vai trò kỹ thuật thay vì theo business domain mà chúng phục vụ. Điều này có nghĩa là code có chức năng kỹ thuật tương tự được đặt cùng một chỗ, bất kể nó xử lý business logic nào.

Cách tiếp cận này phổ biến trong các meta-framework như Next và Nuxt vì sự đơn giản của nó: dễ bắt đầu và hỗ trợ các tính năng như auto-import và file-based routing:

- app
  - components
    - DeliveryCard.jsx
    - DeliveryChoice.jsx
    - RegionSelect.jsx
    - UserAvatar.jsx
  - actions
    - delivery.js
    - region.js
    - user.js
  - composables
    - delivery.js
    - region.js
    - user.js
  - constants
    - delivery.js
    - region.js
    - user.js
  - utils
    - delivery.js
    - region.js
    - user.js
  - stores
    - delivery
      - getters.js
      - actions.js
Pattern này cũng xuất hiện trong các codebase FSD, dưới dạng các folder chung chung:

- features
  - delivery
    - ui
      - components/ ⚠️
- entities
  - recommendations
    - utils/ ⚠️
File cũng có thể là nguồn gốc của desegmentation. Những file như `types.ts` có thể gom nhiều domain lại với nhau, khiến việc điều hướng và refactor sau này trở nên phức tạp, đặc biệt là ở các layer như `pages` hay `widgets`:

- pages
  - delivery
    - index.ts
    - ui
      - DeliveryCard.tsx
      - DeliveryChoice.tsx
      - UserAvatar.tsx
    - model
      - types.ts ⚠️
      - utils.ts ⚠️
    - api
      - endpoints.ts ⚠️
```ts title="pages/delivery/model/types.ts"
// ❌ Bad: Mixed business domains in generic file
export interface DeliveryOption {
  id: string;
  name: string;
  price: number;
}

export interface UserInfo {
  id: string;
  name: string;
  avatar: string;
}
```
```ts title="pages/delivery/model/utils.ts"
// ❌ Bad: Mixed business domains in generic file
export function formatDeliveryPrice(price: number) {
  return `$${price.toFixed(2)}`;
}

export function getUserInitials(name: string) {
  return name.split(' ').map(n => n[0]).join('');
}
```
```ts title="pages/delivery/api/endpoints.ts"
// ❌ Bad: Mixed business domains in generic file
export async function fetchDeliveryOptions() { /* ... */ }
export async function fetchUserInfo() { /* ... */ }
```
## Vấn đề \{#the-problem}

Dù cấu trúc này dễ bắt đầu, nó có thể dẫn đến các vấn đề về khả năng mở rộng trong những dự án lớn hơn:

- Tính gắn kết thấp (low cohesion): Việc chỉnh sửa một tính năng thường đòi hỏi phải sửa file ở nhiều folder lớn khác nhau, chẳng hạn như `pages`, `components` và `stores`.

- Liên kết chặt (tight coupling): Các component có thể có những dependency không lường trước, dẫn đến các chuỗi dependency phức tạp và rối rắm.

- Khó refactor: Cần thêm công sức để tách thủ công phần code liên quan đến một domain cụ thể.

## Giải pháp \{#solution}

Nhóm toàn bộ code liên quan đến một domain cụ thể vào cùng một chỗ.

Tránh các tên folder chung chung như `types`, `components`, `utils`, cũng như các tên file chung chung như `types.ts`, `utils.ts` hay `helpers.ts`. Thay vào đó, hãy dùng những cái tên phản ánh trực tiếp domain mà chúng đại diện.

Tránh các tên file chung chung như `types.ts` nếu có thể, đặc biệt là trong các slice có nhiều domain:

- pages
  - delivery
    - index.tsx
    - ui
      - DeliveryPage.tsx
      - DeliveryCard.tsx
      - DeliveryChoice.tsx
      - UserInfo.tsx
    - model
      - delivery.ts
      - user.ts
## Xem thêm \{#see-also}

* [(Article) About Low Coupling and High Cohesion clearly](https://enterprisecraftsmanship.com/posts/cohesion-coupling-difference/)
* [(Article) Low Coupling and High Cohesion. The Law of Demeter](https://medium.com/german-gorelkin/low-coupling-high-cohesion-d36369fb1be9)
