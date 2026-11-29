# Cross-import

**Cross-import** là một import **giữa các slice khác nhau trong cùng một layer**.

Ví dụ:
- import `features/product` từ `features/cart`
- import `widgets/sidebar` từ `widgets/header`

Cross-import là một code smell: dấu hiệu cảnh báo rằng các slice đang dần trở nên liên kết chặt với nhau (coupling). Trong một số tình huống, chúng có thể khó tránh, nhưng chúng luôn phải là lựa chọn có chủ đích và được ghi lại trong tài liệu hoặc thống nhất trong team/dự án.

**Note:** Các layer `shared` và `app` không có khái niệm slice, vì vậy các import *bên trong* những layer này **không** được coi là cross-import.

## Tại sao đây là một code smell? \{#why-is-this-a-code-smell}

Cross-import không chỉ là vấn đề về phong cách code — chúng thường được coi là một **code smell** vì chúng làm mờ ranh giới giữa các domain và tạo ra các dependency ngầm.

Hãy xét trường hợp slice `cart` phụ thuộc trực tiếp vào business logic của `product`. Thoạt nhìn, điều này có vẻ tiện lợi. Tuy nhiên, nó gây ra một số vấn đề:

1. **Quyền sở hữu và trách nhiệm không rõ ràng.** Khi `cart` import từ `product`, sẽ không rõ slice nào "sở hữu" phần logic dùng chung. Nếu team phụ trách `product` thay đổi implementation nội bộ, họ có thể vô tình làm hỏng `cart`. Sự mơ hồ này khiến việc hiểu codebase và phân công trách nhiệm cho bug hay tính năng trở nên khó khăn hơn.

2. **Giảm tính cô lập và khả năng test.** Một trong những lợi ích chính của kiến trúc dạng slice là mỗi slice có thể được phát triển, test và triển khai độc lập. Cross-import phá vỡ sự cô lập này — giờ đây test `cart` cũng đòi hỏi phải thiết lập cả `product`, và thay đổi ở slice này có thể gây ra lỗi test bất ngờ ở slice khác.

3. **Tăng tải nhận thức.** Làm việc với `cart` cũng đòi hỏi phải tính đến cách `product` được tổ chức và hoạt động. Khi cross-import tích tụ dần, việc truy vết ảnh hưởng của một thay đổi đòi hỏi phải lần theo nhiều code hơn qua ranh giới giữa các slice, và ngay cả những chỉnh sửa nhỏ cũng yêu cầu phải nắm nhiều context hơn.

4. **Con đường dẫn đến circular dependency.** Cross-import thường bắt đầu là dependency một chiều nhưng có thể tiến hóa thành dependency hai chiều (A import B, B import A). Điều này có xu hướng khóa chặt các slice vào nhau, khiến dependency khó gỡ rối hơn và làm tăng chi phí refactor theo thời gian.

Mục đích của ranh giới domain rõ ràng là giữ cho mỗi slice tập trung và có thể thay đổi trong phạm vi trách nhiệm của chính nó. Khi các dependency lỏng lẻo (loose coupling), việc dự đoán ảnh hưởng của một thay đổi và giới hạn phạm vi review cũng như test trở nên dễ dàng hơn. Cross-import làm suy yếu sự phân tách này, mở rộng phạm vi ảnh hưởng của thay đổi và làm tăng chi phí refactor theo thời gian — đó là lý do chúng được coi là một code smell đáng được xử lý.

Trong các phần dưới đây, chúng tôi trình bày những vấn đề này thường xuất hiện như thế nào trong các dự án thực tế và những chiến lược bạn có thể dùng để giải quyết chúng.

## Cross-import trong layer Entities \{#entities-layer-cross-imports}

Cross-import trong `entities` thường do việc chia entity quá nhỏ. Trước khi dùng đến `@x`, hãy cân nhắc xem có nên gộp các ranh giới lại hay không.
Một số team dùng `@x` như một bề mặt cross-import chuyên biệt cho `entities`, nhưng nó nên được coi là **giải pháp cuối cùng** — một **sự thỏa hiệp cần thiết**, chứ không phải một cách tiếp cận được khuyến nghị.

Hãy coi `@x` như một cổng tường minh cho những tham chiếu domain không thể tránh khỏi — không phải một cơ chế tái sử dụng đa năng. Lạm dụng nó có xu hướng khóa chặt ranh giới giữa các entity và khiến việc refactor ngày càng tốn kém theo thời gian.

Để biết chi tiết về `@x`, xem [tài liệu Public API](/vi/docs/reference/public-api).

Để xem các ví dụ cụ thể về tham chiếu chéo giữa các business entity, xem:
- [Hướng dẫn Types — Business entities và cross-references của chúng](/vi/docs/guides/examples/types#business-entities-and-their-cross-references)
- [Tham khảo Layers — Entities](/vi/docs/reference/layers#entities)

## Features và widgets: Nhiều chiến lược \{#features-and-widgets-multiple-strategies}

Trong các layer `features` và `widgets`, thực tế hơn là nói rằng có **nhiều chiến lược** để xử lý cross-import, thay vì tuyên bố rằng chúng **luôn bị cấm**. Phần này tập trung ít vào code mà nhiều hơn vào các **pattern** bạn có thể lựa chọn tùy theo bối cảnh của team và sản phẩm.

### Chiến lược A: Gộp slice \{#strategy-a-slice-merge}

Nếu hai slice không thực sự độc lập và luôn được thay đổi cùng nhau, hãy gộp chúng thành một slice lớn hơn.

Ví dụ (trước):
- `features/profile`
- `features/profileSettings`

Nếu hai slice này liên tục cross-import lẫn nhau và trên thực tế luôn thay đổi như một khối, thì nhiều khả năng chúng chỉ là một feature. Trong trường hợp đó, gộp thành `features/profile` thường là lựa chọn đơn giản và gọn gàng hơn.

### Chiến lược B: Đẩy các flow domain dùng chung xuống `entities` (chỉ domain) \{#strategy-b-push-shared-domain-flows-down-into-entities-domain-only}

Nếu nhiều feature dùng chung một flow ở cấp domain, hãy chuyển flow đó vào một domain slice bên trong `entities` (ví dụ: `entities/session`).

Các nguyên tắc chính:
- `entities` **chỉ chứa domain type và domain logic**
- UI vẫn nằm trong `features` / `widgets`
- các feature import và sử dụng domain logic từ `entities`

Ví dụ, nếu cả `features/auth` và `features/profile` đều cần kiểm tra session, hãy đặt các hàm domain liên quan đến session vào `entities/session` và tái sử dụng chúng từ cả hai feature.

Để có thêm hướng dẫn, xem [Tham khảo Layers — Entities](/vi/docs/reference/layers#entities).

### Chiến lược C: Compose từ layer cao hơn (pages / app) \{#strategy-c-compose-from-an-upper-layer-pages--app}

Thay vì kết nối các slice trong cùng một layer bằng cross-import, hãy compose chúng ở cấp cao hơn (`pages` / `app`). Cách tiếp cận này sử dụng các pattern **Inversion of Control (IoC)** — thay vì các slice biết về nhau, một layer cao hơn sẽ lắp ghép và kết nối chúng.

Các kỹ thuật IoC phổ biến bao gồm:
- **Render props (React)**: Truyền component hoặc render function dưới dạng props
- **Slots (Vue)**: Dùng named slot để inject nội dung từ component cha
- **Dependency injection**: Truyền dependency thông qua props hoặc context

#### Ví dụ composition cơ bản (React): \{#basic-composition-example-react}

```tsx title="features/userProfile/index.ts"
export { UserProfilePanel } from './ui/UserProfilePanel';
```

```tsx title="features/activityFeed/index.ts"
export { ActivityFeed } from './ui/ActivityFeed';
```

```tsx title="pages/UserDashboardPage.tsx"
import React from 'react';
import { UserProfilePanel } from '@/features/userProfile';
import { ActivityFeed } from '@/features/activityFeed';

export function UserDashboardPage() {
    return (
        <div>
            <UserProfilePanel />
            <ActivityFeed />
        </div>
    );
}
```

Với cấu trúc này, `features/userProfile` và `features/activityFeed` không biết về nhau. `pages/UserDashboardPage` compose chúng lại để tạo thành màn hình hoàn chỉnh.

#### Ví dụ render props (React): \{#render-props-example-react}

Khi một feature cần render nội dung từ feature khác, hãy dùng render props để đảo ngược dependency:

```tsx title="features/commentList/ui/CommentList.tsx"
interface CommentListProps {
    comments: Comment[];
    renderUserAvatar?: (userId: string) => React.ReactNode;
}

export function CommentList({ comments, renderUserAvatar }: CommentListProps) {
    return (
        <ul>
            {comments.map(comment => (
                <li key={comment.id}>
                    {renderUserAvatar?.(comment.userId)}
                    <span>{comment.text}</span>
                </li>
            ))}
        </ul>
    );
}
```

```tsx title="pages/PostPage.tsx"
import { CommentList } from '@/features/commentList';
import { UserAvatar } from '@/features/userProfile';

export function PostPage() {
    return (
        <CommentList
            comments={comments}
            renderUserAvatar={(userId) => <UserAvatar userId={userId} />}
        />
    );
}
```

Giờ đây `CommentList` không import từ `userProfile` — page sẽ inject avatar component vào.

#### Ví dụ slots (Vue): \{#slots-example-vue}

Hệ thống slot của Vue cung cấp một cách tự nhiên để compose các feature mà không cần cross-import:

```vue title="features/commentList/ui/CommentList.vue"
<template>
    <ul>
        <li v-for="comment in comments" :key="comment.id">
            <slot name="avatar" :userId="comment.userId" />
            <span>{{ comment.text }}</span>
        </li>
    </ul>
</template>

<script setup lang="ts">
defineProps<{
    comments: Comment[];
}>();
</script>
```

```vue title="pages/PostPage.vue"
<template>
    <CommentList :comments="comments">
        <template #avatar="{ userId }">
            <UserAvatar :userId="userId" />
        </template>
    </CommentList>
</template>

<script setup lang="ts">
import { CommentList } from '@/features/commentList';
import { UserAvatar } from '@/features/userProfile';
</script>
```

Feature `CommentList` vẫn độc lập với `userProfile`. Page dùng slot để compose chúng lại với nhau.

### Chiến lược D: Chỉ tái sử dụng giữa các feature thông qua Public API \{#strategy-d-cross-feature-reuse-only-via-public-api}

Nếu các chiến lược trên không phù hợp với trường hợp của bạn và việc tái sử dụng giữa các feature thực sự không thể tránh khỏi, chỉ cho phép điều đó thông qua một **Public API** tường minh (ví dụ: các hook hoặc UI component được export). Tránh truy cập trực tiếp vào `store`/`model` hay các chi tiết implementation nội bộ của slice khác.

Khác với các chiến lược A–C nhằm loại bỏ cross-import, chiến lược này chấp nhận chúng nhưng giảm thiểu rủi ro bằng các ranh giới nghiêm ngặt.

#### Ví dụ code: \{#example-code}

```tsx title="features/auth/index.ts"

export { useAuth } from './model/useAuth';
export { AuthButton } from './ui/AuthButton';
```

```tsx title="features/profile/ui/ProfileMenu.tsx"

import React from 'react';
import { useAuth, AuthButton } from '@/features/auth';

export function ProfileMenu() {
    const { user } = useAuth();

    if (!user) {
        return <AuthButton />;
    }

    return <div>{user.name}</div>;
}
```

Ví dụ, ngăn `features/profile` import từ các đường dẫn như `features/auth/model/internal/*`. Chỉ giới hạn việc sử dụng ở những gì `features/auth` expose một cách tường minh qua Public API của nó.

## Khi nào nên coi cross-import là một vấn đề? \{#when-should-cross-imports-be-treated-as-a-problem}

Sau khi xem qua các chiến lược này, một câu hỏi tự nhiên là:

> Khi nào thì có thể giữ một cross-import, và khi nào nên coi nó là một code smell và refactor?

Các dấu hiệu cảnh báo phổ biến:
- phụ thuộc trực tiếp vào store/model/business logic của slice khác
- deep import vào các file nội bộ của slice khác
- **dependency hai chiều** (A import B, và B import A)
- thay đổi ở một slice thường xuyên làm hỏng slice khác
- những flow lẽ ra nên được compose trong `pages` / `app`, nhưng lại bị ép thành cross-import trong cùng một layer

Khi thấy những dấu hiệu này, hãy coi cross-import là một **code smell** và cân nhắc áp dụng ít nhất một trong các chiến lược ở trên.

## Mức độ nghiêm ngặt là quyết định của team/dự án \{#how-strict-you-are-is-a-teamproject-decision}

Việc áp dụng các quy tắc này nghiêm ngặt đến mức nào phụ thuộc vào team và dự án.

Ví dụ:
- Ở **các sản phẩm giai đoạn đầu** với nhiều thử nghiệm, cho phép một số cross-import có thể là sự đánh đổi thực tế để đổi lấy tốc độ.
- Ở **các hệ thống tồn tại lâu dài hoặc chịu nhiều quy định** (ví dụ: fintech hay các dịch vụ quy mô lớn), ranh giới chặt chẽ hơn thường mang lại lợi ích về khả năng bảo trì và tính ổn định.

Cross-import ở đây không phải là điều cấm tuyệt đối. Chúng là những dependency **nhìn chung nên tránh**, nhưng đôi khi được sử dụng có chủ đích.

Nếu bạn quyết định thêm một cross-import:
- hãy coi đó là một lựa chọn kiến trúc có chủ đích
- ghi lại lý do
- xem xét lại nó định kỳ khi hệ thống phát triển

Các team nên thống nhất về:
- mức độ nghiêm ngặt mà họ muốn
- cách thể hiện nó trong lint rule, code review và tài liệu
- khi nào và bằng cách nào đánh giá lại các cross-import hiện có theo thời gian

## Tham khảo \{#references}

- [(Thread) About the supposed inevitability of cross-ports](https://t.me/feature_sliced/4515)
- [(Thread) About resolving cross-ports in entities](https://t.me/feature_sliced/3678)
- [(Thread) About cross-imports and responsibility](https://t.me/feature_sliced/3287)
- [(Thread) About imports between segments](https://t.me/feature_sliced/4021)
- [(Thread) About cross-imports inside shared](https://t.me/feature_sliced/3618)
