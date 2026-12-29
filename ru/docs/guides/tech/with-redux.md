# Использование с Redux

Если добавить Redux в проект на FSD, сразу встают вопросы: где собирать хранилище, как разложить состояние по слайсам и как всё это типизировать.

Примеры написаны для Redux Toolkit 2, React Redux 9 и Redux 5.

За основу взят небольшой магазин с двумя страницами: каталогом и корзиной.

## Сборка хранилища \{#store-setup\}

Хранилище собирается в `app`, а типизированные хуки лежат в `shared/store`:

- src
  - app
    - store
      - root-reducer.ts
      - listener-middleware.ts
      - store.ts сборка хранилища
      - index.ts
    - providers
      - store-provider.tsx
  - shared
    - api
      - base-query.ts токен и обработка 401
      - base-api.ts общий экземпляр RTK Query
      - endpoints
        - products.ts
        - orders.ts
      - index.ts
    - auth
      - auth-slice.ts
      - index.ts
    - config/
    - store
      - hooks.ts типизированные хуки
      - index.ts
Корневой редьюсер объединяет все Redux-слайсы. До слайсов корзины и каталога дойдём в [следующем разделе](#creating-slices):

```typescript title="src/app/store/root-reducer.ts"
import { combineSlices } from '@reduxjs/toolkit';
import { filtersSlice } from 'pages/catalog';
import { cartSlice } from 'features/cart';
import { baseApi } from 'shared/api';
import { authSlice } from 'shared/auth';

export const rootReducer = combineSlices(baseApi, authSlice, cartSlice, filtersSlice);
```

```typescript title="src/app/store/store.ts"
import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from 'shared/api';
import { rootReducer } from './root-reducer';

export const store = configureStore({
    reducer: rootReducer,
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(baseApi.middleware),
});
```

`combineSlices` берёт ключи из имён Redux-слайсов. Если хочется задать их вручную, подойдёт `combineReducers`.

```tsx title="src/app/providers/store-provider.tsx"
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { store } from '../store';

interface IStoreProviderProps {
    children: ReactNode;
}

export const StoreProvider = ({ children }: IStoreProviderProps) => (
    <Provider store={ store }>
        { children }
    </Provider>
);
```

**Серверный рендеринг:** Если приложение рендерится на сервере, из `app/store` лучше экспортировать не готовый `store`, а функцию `makeStore`, иначе одно хранилище достанется всем пользователям сразу. В `StoreProvider` свой экземпляр можно создать через `useState(makeStore)`.

**Note:** Если страницы загружаются лениво, вместе с `filtersSlice` из `pages/catalog` в основной бандл может попасть и код самой страницы. В этом случае [редьюсеры тоже можно подключать лениво](#lazy-loading).

## Создание Redux-слайсов \{#creating-slices\}

Место для состояния зависит от того, где оно используется:

| Состояние | Где хранить |
| --- | --- |
| Нужно только одному компоненту: открыто ли меню, что введено в поле | `useState` - Redux тут не нужен |
| Относится к конкретной странице или фиче | сегмент `model` её слайса |
| Данные с сервера | кеш RTK Query, эндпоинты в `shared/api` |
| Сессия и токен | `shared/auth` |

Redux-слайсы, селекторы и thunk-функции лежат в сегменте `model`.

- src
  - pages
    - catalog
      - model
        - filters-slice.ts состояние, нужное только каталогу
      - ui
        - cart-counter.tsx
        - catalog.tsx
      - index.ts
    - cart
      - model
        - checkout.ts
        - select-cart-lines.ts
      - ui
        - cart.tsx
      - index.ts
  - features
    - cart
      - model
        - cart-slice.ts состояние, нужное обеим страницам
      - index.ts
### Состояние для нескольких страниц \{#shared-state\}

Корзиной пользуются обе страницы, поэтому её состояние лежит в `features`:

```typescript title="src/features/cart/model/cart-slice.ts"
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface ICartState {
    quantities: Record<string, number>;
}

const initialState: ICartState = {
    quantities: {},
};

export const cartSlice = createSlice({
    name: 'cart',
    initialState,
    reducers: {
        productAdded: (state, { payload: id }: PayloadAction<string>) => {
            state.quantities[id] = (state.quantities[id] ?? 0) + 1;
        },
        productRemoved: (state, { payload: id }: PayloadAction<string>) => {
            delete state.quantities[id];
        },
        cartCleared: () => initialState,
    },
    selectors: {
        selectQuantities: state => state.quantities,
        selectCartCount: state => Object.values(state.quantities).reduce((sum, quantity) => sum + quantity, 0),
    },
});

export const { productAdded, productRemoved, cartCleared } = cartSlice.actions;
export const { selectQuantities, selectCartCount } = cartSlice.selectors;
```

В корзине хранятся только идентификаторы и количество. Названия и цены приходят с сервера, дублировать их здесь незачем.

Действия лучше называть по тому, что произошло, а не по тому, какое поле меняется: `productAdded`, а не `setQuantities`. Тогда на то же событие смогут отреагировать и другие Redux-слайсы.

### Состояние одной страницы \{#page-state\}

Поиск есть только в каталоге, но запрос не должен пропадать, пока пользователь ходит в корзину и обратно:

```typescript title="src/pages/catalog/model/filters-slice.ts"
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const initialState = {
    query: '',
};

export const filtersSlice = createSlice({
    name: 'catalogFilters',
    initialState,
    reducers: {
        queryChanged: (state, { payload }: PayloadAction<string>) => {
            state.query = payload;
        },
    },
    selectors: {
        selectQuery: state => state.query,
    },
});

export const { queryChanged } = filtersSlice.actions;
export const { selectQuery } = filtersSlice.selectors;
```

Имена Redux-слайсов общие на всё приложение, поэтому `catalogFilters` лучше, чем просто `filters`. Если два имени совпадут, `combineSlices` молча оставит последний слайс.

**Без RTK или в старых версиях:** Если в проекте нет RTK, типы действий, функции для их создания, редьюсер и селекторы удобно держать вместе в сегменте `model`.

Если в вашей версии RTK ещё нет поля `selectors`, селекторы можно написать обычными функциями: `(state: IStateWithCart) => state.cart.quantities`. В `IStateWithCart` достаточно описать один ключ `cart`, и общий тип состояния не понадобится.

## Использование в компонентах \{#usage-in-components\}

Подписываться на хранилище лучше там, где данные выводятся. Если читать количество товаров прямо в `Catalog`, при каждом добавлении в корзину перерисуется весь список, поэтому счётчик вынесен в отдельный компонент:

```tsx title="src/pages/catalog/ui/cart-counter.tsx"
import { useSelector } from 'react-redux';
import { selectCartCount } from 'features/cart';

export const CartCounter = () => {
    const count = useSelector(selectCartCount);

    return (
        <p>Товаров в корзине: { count }</p>
    );
};
```

```tsx title="src/pages/catalog/ui/catalog.tsx"
import { useSelector } from 'react-redux';
import { productAdded } from 'features/cart';
import { useGetProductsQuery } from 'shared/api';
import { useAppDispatch } from 'shared/store';
import { queryChanged, selectQuery } from '../model/filters-slice';
import { CartCounter } from './cart-counter';

export const Catalog = () => {
    const dispatch = useAppDispatch();
    const query = useSelector(selectQuery);
    const { data: products, isLoading } = useGetProductsQuery();

    if (isLoading) {
        return (
            <div>Загрузка...</div>
        );
    }

    return (
        <>
            <CartCounter />
            <input value={ query } onChange={ ({ target }) => dispatch(queryChanged(target.value)) } />
            <ul>
                { products?.map(({ id, title }) => title.includes(query) && (
                    <li key={ id }>
                        { title }
                        <button onClick={ () => dispatch(productAdded(id)) }>В корзину</button>
                    </li>
                )) }
            </ul>
        </>
    );
};
```

`useAppDispatch` - это `useDispatch` с типами. Как его создать, показано в следующем разделе.

## Типизация \{#typing\}

Полный тип состояния известен только в `app`, а типизированные хуки нужны и слоям ниже. Решить это можно тремя способами.

| Способ | Когда подходит |
| --- | --- |
| Без общего типа состояния | Вариант по умолчанию для RTK 2 |
| Глобальные типы | Нужен доступ ко всему состоянию, например через `getState` в thunk-функциях |
| Корневой редьюсер в `shared` | Редьюсеры подключаются лениво |

Селекторы из `createSlice` уже знают, какая часть состояния им нужна: в `selectCartCount` можно передать любое состояние с ключом `cart`. Обычный `useSelector` выведет типы сам, так что типизировать остаётся только `dispatch`:

```typescript title="src/shared/store/hooks.ts"
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';

export type TAppDispatch = ThunkDispatch<unknown, unknown, UnknownAction>;

export const useAppDispatch = useDispatch.withTypes<TAppDispatch>();
```

Минус в том, что TypeScript не подскажет, если забыть подключить редьюсер к хранилищу. Ошибка всплывёт уже при запуске.

Слой `app` объявляет типы глобально, а `shared` использует их без импорта. Связь между слоями получается неявной, но эти типы почти не меняются, поэтому на практике она редко мешает:

```typescript title="src/app/store/store.ts"
// ...

declare global {
    type TRootState = ReturnType<typeof store.getState>;
    type TAppDispatch = typeof store.dispatch;
}
```

```typescript title="src/shared/store/hooks.ts"
import { useDispatch, useSelector } from 'react-redux';

export const useAppDispatch = useDispatch.withTypes<TAppDispatch>();
export const useAppSelector = useSelector.withTypes<TRootState>();
```

```typescript title="src/shared/store/create-app-async-thunk.ts"
import { createAsyncThunk } from '@reduxjs/toolkit';

interface IThunkConfig {
    state: TRootState;
    dispatch: TAppDispatch;
}

export const createAppAsyncThunk = createAsyncThunk.withTypes<IThunkConfig>();
```

С этим способом строка `import type { TAppDispatch } from 'shared/store'` из следующих примеров не нужна: глобальные типы не импортируют.

С `TRootState` любой слой видит состояние всего приложения. Читать через него чужие данные напрямую, вроде `state.cart.quantities`, не стоит: для этого у слайса есть селекторы.

Корневой редьюсер лежит в `shared` и ничего не знает о конкретных Redux-слайсах. Каждый из них подключает себя сам и дополняет тип состояния. Пример есть в разделе [«Ленивое подключение редьюсеров»](#lazy-loading).

## Асинхронная логика \{#async-logic\}

Thunk-функцию удобно держать рядом с состоянием, которым она управляет. Если она работает с несколькими слайсами, её место слоем выше. Например, при оформлении заказа нужно отправить запрос и очистить корзину, поэтому `checkout` лежит на странице:

```typescript title="src/pages/cart/model/checkout.ts"
import { cartCleared } from 'features/cart';
import { ordersApi, type TOrderItems } from 'shared/api';
import type { TAppDispatch } from 'shared/store';

export const checkout = (items: TOrderItems) => async (dispatch: TAppDispatch) => {
    const { id } = await dispatch(ordersApi.endpoints.createOrder.initiate(items, { track: false })).unwrap();

    dispatch(cartCleared());

    return id;
};
```

До `ordersApi` дойдём [чуть ниже](#rtk-query).

### RTK Query \{#rtk-query\}

Экземпляр `createApi` лучше заводить один на базовый URL, а не на каждый ресурс. Теги работают только внутри одного экземпляра: если заказы и товары окажутся в разных, после создания заказа список товаров не обновится. Общий экземпляр можно положить в `shared/api`, а эндпоинты добавлять через `injectEndpoints`:

```typescript title="src/shared/api/base-api.ts"
import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery } from './base-query';

export const baseApi = createApi({
    reducerPath: 'api',
    baseQuery,
    tagTypes: ['Product'],
    endpoints: () => ({}),
});
```

Сами эндпоинты лежат там же, по файлу на каждый ресурс:

```typescript title="src/shared/api/endpoints/products.ts"
import { baseApi } from '../base-api';

export interface IProduct {
    id: string;
    title: string;
    price: number;
}

export const productsApi = baseApi.injectEndpoints({
    endpoints: build => ({
        getProducts: build.query<IProduct[], void>({
            query: () => '/products',
            providesTags: ['Product'],
        }),
    }),
});

export const { useGetProductsQuery } = productsApi;
```

```typescript title="src/shared/api/endpoints/orders.ts"
import { baseApi } from '../base-api';

export interface IOrder {
    id: string;
}

export type TOrderItems = Record<string, number>;

export const ordersApi = baseApi.injectEndpoints({
    endpoints: build => ({
        createOrder: build.mutation<IOrder, TOrderItems>({
            query: body => ({ url: '/orders', method: 'POST', body }),
            invalidatesTags: ['Product'],
        }),
    }),
});

export const { useCreateOrderMutation } = ordersApi;
```

Если запрос нужен только одной странице или фиче, вызов `baseApi.injectEndpoints` можно перенести в сегмент `api` её слайса.

Список `tagTypes` общий для всего приложения. Если он сильно разрастётся, слайсы могут добавлять свои теги сами, через `baseApi.enhanceEndpoints({ addTagTypes: [...] })`.

Если эндпоинты генерируются из OpenAPI с помощью `@rtk-query/codegen-openapi`, результату тоже место в `shared/api`. Править сгенерированные файлы не стоит: при следующем запуске всё затрётся. Теги и другие настройки можно добавить в соседнем файле через `enhanceEndpoints`.

**Note:** Ответы RTK Query лучше не копировать в свои Redux-слайсы: одни и те же данные окажутся в двух местах, и синхронизировать их придётся вручную. Если они нужны в селекторе, подойдёт `endpoints.*.select()`, как в разделе [«Селекторы на основе нескольких слайсов»](#combining-selectors).

### Токен и ошибка 401 \{#auth-in-base-query\}

Токен лежит в `shared/auth`, поэтому в `shared/api` его можно прочитать обычным селектором, и тип состояния из `app` для этого не нужен:

```typescript title="src/shared/auth/auth-slice.ts"
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface IAuthState {
    token: string | null;
}

const initialState: IAuthState = {
    token: null,
};

export const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        sessionStarted: (state, { payload }: PayloadAction<string>) => {
            state.token = payload;
        },
        sessionEnded: () => initialState,
    },
    selectors: {
        selectToken: state => state.token,
    },
});

export const { sessionStarted, sessionEnded } = authSlice.actions;
export const { selectToken } = authSlice.selectors;
```

```typescript title="src/shared/api/base-query.ts"
import {
    fetchBaseQuery,
    type BaseQueryFn,
    type FetchArgs,
    type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { selectToken, sessionEnded } from 'shared/auth';
import { API_URL } from 'shared/config';

type TStateWithAuth = Parameters<typeof selectToken>[0];
type TBaseQuery = BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>;

const fetchWithToken = fetchBaseQuery({
    baseUrl: API_URL,
    prepareHeaders: (headers, { getState }) => {
        const token = selectToken(getState() as TStateWithAuth);

        if (token) {
            headers.set('Authorization', `Bearer ${ token }`);
        }

        return headers;
    },
});

export const baseQuery: TBaseQuery = async (args, api, extraOptions) => {
    const result = await fetchWithToken(args, api, extraOptions);

    if (result.error?.status === 401 && selectToken(api.getState() as TStateWithAuth)) {
        api.dispatch(sessionEnded());
    }

    return result;
};
```

Проверка токена здесь важна, без неё запросы зациклятся: после сброса кеша открытая страница повторит их уже без токена, снова получит 401 и снова сбросит кеш.

## Связь между слайсами \{#communication-between-slices\}

Если двум слайсам на одном слое нужно работать вместе, варианты стоит пробовать по порядку:

1. **Объединить слайсы**, если они всегда меняются вместе.
2. **Поднять логику слоем выше.** Действия обоих слайсов может отправлять thunk-функция на странице или в фиче, как это делает `checkout`.
3. **Связать их в `app`** через listener middleware.

### Селекторы на основе нескольких слайсов \{#combining-selectors\}

Количество товаров хранится в корзине, а цены в кеше RTK Query. Страница собирает их вместе:

```typescript title="src/pages/cart/model/select-cart-lines.ts"
import { createSelector } from '@reduxjs/toolkit';
import { selectQuantities } from 'features/cart';
import { productsApi } from 'shared/api';

interface ICartLine {
    id: string;
    title: string;
    total: number;
}

const selectProducts = createSelector(
    [productsApi.endpoints.getProducts.select()],
    ({ data }) => data,
);

export const selectCartLines = createSelector(
    [selectQuantities, selectProducts],
    (quantities, products = []) => products.reduce<ICartLine[]>((lines, { id, title, price }) => {
        if (id in quantities) {
            lines.push({ id, title, total: price * quantities[id] });
        }

        return lines;
    }, []),
);
```

`selectProducts` берёт из кеша только `data`, иначе список пересчитывался бы каждый раз, когда меняется статус запроса.

`select()` только читает кеш, сам запрос он не отправляет. Для этого подойдёт `useQuerySubscription`: в отличие от `useGetProductsQuery`, он не перерисовывает компонент при смене статуса:

```tsx title="src/pages/cart/ui/cart.tsx"
import { useSelector } from 'react-redux';
import { selectQuantities } from 'features/cart';
import { productsApi } from 'shared/api';
import { useAppDispatch } from 'shared/store';
import { checkout } from '../model/checkout';
import { selectCartLines } from '../model/select-cart-lines';

export const Cart = () => {
    const dispatch = useAppDispatch();
    const lines = useSelector(selectCartLines);
    const quantities = useSelector(selectQuantities);

    productsApi.endpoints.getProducts.useQuerySubscription();

    return (
        <>
            <ul>
                { lines.map(({ id, title, total }) => (
                    <li key={ id }>{ title }: { total }</li>
                )) }
            </ul>
            <button onClick={ () => dispatch(checkout(quantities)) }>Оформить заказ</button>
        </>
    );
};
```

### Реакция на действия с нижних слоёв \{#reacting-to-lower-layers\}

Корзина может и сама очищаться после успешного заказа. Для этого действие с нижнего слоя можно обработать в `extraReducers`, а `cartCleared` убрать из `checkout`:

```typescript title="src/features/cart/model/cart-slice.ts"
import { ordersApi } from 'shared/api';

export const cartSlice = createSlice({
    // ...
    extraReducers: builder => {
        builder.addMatcher(ordersApi.endpoints.createOrder.matchFulfilled, () => initialState);
    },
});
```

### Сброс состояния при выходе \{#reset-on-logout\}

Можно обрабатывать `sessionEnded` в каждом Redux-слайсе, но рано или поздно в каком-то из них про это забудут, и следующий пользователь увидит чужие данные. Надёжнее сбросить всё сразу в корневом редьюсере:

```typescript title="src/app/store/root-reducer.ts"
import { combineSlices, type UnknownAction } from '@reduxjs/toolkit';
import { filtersSlice } from 'pages/catalog';
import { cartSlice } from 'features/cart';
import { baseApi } from 'shared/api';
import { authSlice, sessionEnded } from 'shared/auth';

const appReducer = combineSlices(baseApi, authSlice, cartSlice, filtersSlice);

type TAppState = ReturnType<typeof appReducer>;

export const rootReducer = (state: TAppState | undefined, action: UnknownAction) => {
    if (sessionEnded.match(action)) {
        return appReducer({ api: state?.api }, action);
    }

    return appReducer(state, action);
};
```

Ключ `api` оставлен намеренно: в нём RTK Query хранит служебные данные. Кеш запросов очищается отдельно, через `resetApiState`. Пример есть в разделе [«Listener middleware»](#listener-middleware).

### Listener middleware \{#listener-middleware\}

Обработчикам, которые касаются всего приложения, место в `app`. Например, этот очищает кеш RTK Query при выходе:

```typescript title="src/app/store/listener-middleware.ts"
import { createListenerMiddleware } from '@reduxjs/toolkit';
import { baseApi } from 'shared/api';
import { sessionEnded } from 'shared/auth';

export const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
    actionCreator: sessionEnded,
    effect: (_, { dispatch }) => {
        dispatch(baseApi.util.resetApiState());
    },
});
```

В `configureStore` этот middleware должен стоять первым:

```typescript
middleware: getDefaultMiddleware => getDefaultMiddleware()
    .prepend(listenerMiddleware.middleware)
    .concat(baseApi.middleware),
```

Если обработчик относится к одному слайсу, его можно оставить там, а в `app` только подключить. Например, корзина может отправлять событие в аналитику:

```typescript title="src/features/cart/model/track-cart.ts"
import type { ThunkDispatch, TypedStartListening, UnknownAction } from '@reduxjs/toolkit';
import { track } from 'shared/analytics';
import { productAdded } from './cart-slice';

type TStartListening = TypedStartListening<unknown, ThunkDispatch<unknown, unknown, UnknownAction>>;

export const trackCart = (startListening: TStartListening) => {
    startListening({
        actionCreator: productAdded,
        effect: ({ payload: id }) => track('product_added', id),
    });
};
```

```typescript title="src/app/store/listener-middleware.ts"
import { trackCart } from 'features/cart';

// ...

trackCart(listenerMiddleware.startListening);
```

**Note:** С `redux-saga` и `redux-observable` всё так же: саги и эпики лежат в `model` своих слайсов, а корневая сага или корневой эпик в `app/store`.

## Ленивое подключение редьюсеров \{#lazy-loading\}

Чтобы редьюсер загружался вместе со своей страницей, корневой редьюсер можно перенести в `shared`, а Redux-слайсы будут подключать себя сами:

```typescript title="src/shared/store/root-reducer.ts"
import { combineSlices } from '@reduxjs/toolkit';
import { baseApi } from 'shared/api';
import { authSlice } from 'shared/auth';

export interface ILazyLoadedSlices {}

export const rootReducer = combineSlices(baseApi, authSlice).withLazyLoadedSlices<ILazyLoadedSlices>();

export type TRootState = ReturnType<typeof rootReducer>;
```

```typescript title="src/shared/store/hooks.ts"
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import type { TRootState } from './root-reducer';

export type TAppDispatch = ThunkDispatch<TRootState, unknown, UnknownAction>;

export const useAppDispatch = useDispatch.withTypes<TAppDispatch>();
export const useAppSelector = useSelector.withTypes<TRootState>();
```

```typescript title="src/pages/catalog/model/filters-slice.ts"
import { createSlice, type WithSlice } from '@reduxjs/toolkit';
import { rootReducer } from 'shared/store';

const filtersSlice = createSlice({
    // ...
});

declare module 'shared/store' {
    export interface ILazyLoadedSlices extends WithSlice<typeof filtersSlice> {}
}

const injectedSlice = filtersSlice.injectInto(rootReducer);

export const { queryChanged } = injectedSlice.actions;
export const { selectQuery } = injectedSlice.selectors;
```

Несколько моментов, которые стоит помнить:

- `rootReducer` в `app/store/store.ts` теперь импортируется из `shared/store`.
- `filtersSlice` можно убрать из публичного API страницы: в `app` он больше не нужен.
- Сразу после подключения `state.catalogFilters` ещё не определён и появится только со следующим действием. Читать его лучше через селекторы из `injectedSlice`: до этого момента они вернут начальное состояние.
- [Сброс состояния](#reset-on-logout) остаётся в `app`: там можно обернуть `rootReducer` из `shared/store`.
- `ILazyLoadedSlices` нужно экспортировать из публичного API `shared/store`. Иначе `declare module` не дополнит тип состояния, а TypeScript об этом не предупредит.

С эндпоинтами RTK Query ничего делать не нужно: они подключаются сами, как только импортируется их файл.

## См. также \{#see-also\}

- [Документация Redux Toolkit](https://redux-toolkit.js.org/)
- [Документация React Redux](https://react-redux.js.org/)
- [Рекомендации по стилю кода Redux](https://redux.js.org/style-guide/)
- [Разделение кода в RTK Query](https://redux-toolkit.js.org/rtk-query/usage/code-splitting)
- [Настройка Redux Toolkit с Next.js](https://redux-toolkit.js.org/usage/nextjs)
