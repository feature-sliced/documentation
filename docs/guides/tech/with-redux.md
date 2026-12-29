# Usage with Redux

Adding Redux to an FSD project raises a few questions: where to set up the store, where each piece of state belongs, and how to type it all.

The examples use Redux Toolkit 2, React Redux 9, and Redux 5.

The examples are based on a small shop with two pages: a catalog and a cart.

## Setting up the store \{#store-setup\}

The store is put together in `app`, and typed hooks live in `shared/store`:

- src
  - app
    - store
      - root-reducer.ts
      - listener-middleware.ts
      - store.ts store setup
      - index.ts
    - providers
      - store-provider.tsx
  - shared
    - api
      - base-query.ts token and 401 handling
      - base-api.ts shared RTK Query instance
      - endpoints
        - products.ts
        - orders.ts
      - index.ts
    - auth
      - auth-slice.ts
      - index.ts
    - config/
    - store
      - hooks.ts typed hooks
      - index.ts
The root reducer brings all the Redux slices together. We'll create the cart and catalog ones in the [next section](#creating-slices):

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

`combineSlices` derives the keys from the Redux slice names. If you'd rather set them yourself, use `combineReducers`.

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

**Server-side rendering:** If you render on the server, export a `makeStore` function from `app/store` instead of a ready-made `store`, so that requests from different users don't share one store. `StoreProvider` can then create its own instance with `useState(makeStore)`.

**Note:** If your pages are lazy-loaded, importing `filtersSlice` from `pages/catalog` can pull the whole page into the main bundle. In that case, [lazy-load your reducers](#lazy-loading).

## Creating Redux slices \{#creating-slices\}

Where a piece of state goes depends on who uses it:

| State | Where it goes |
| --- | --- |
| Local to one component, such as an open menu or input text | `useState` - no Redux needed |
| Belongs to a page or a feature | the `model` segment of that slice |
| Server data | RTK Query cache, endpoints in `shared/api` |
| Session and token | `shared/auth` |

Redux slices, selectors, and thunks go in the `model` segment.

- src
  - pages
    - catalog
      - model
        - filters-slice.ts state used only by the catalog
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
        - cart-slice.ts state used by both pages
      - index.ts
### State shared between pages \{#shared-state\}

Both pages use the cart, so its state lives in `features`:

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

The cart stores only IDs and quantities. Titles and prices come from the server, so there's no need to duplicate them here.

Name actions after what happened rather than which field changes: `productAdded`, not `setQuantities`. Other Redux slices can then respond to the same event.

### Page-specific state \{#page-state\}

Only the catalog uses the search query, but it should survive a trip to the cart and back:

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

Redux slice names share a single namespace across the app, so prefer `catalogFilters` over `filters`. If two names clash, `combineSlices` silently keeps the last one.

**Without RTK or on older versions:** If you're not using RTK, keep action types, action creators, the reducer, and selectors together in the `model` segment.

If your version of RTK doesn't support the `selectors` field, write selectors as plain functions: `(state: IStateWithCart) => state.cart.quantities`. Include only the `cart` key in `IStateWithCart`, and you won't need a shared state type.

## Usage in components \{#usage-in-components\}

Subscribe to the store as close as possible to where the data is rendered. If `Catalog` read the cart count itself, adding a product would re-render the entire list, so the counter gets its own component:

```tsx title="src/pages/catalog/ui/cart-counter.tsx"
import { useSelector } from 'react-redux';
import { selectCartCount } from 'features/cart';

export const CartCounter = () => {
    const count = useSelector(selectCartCount);

    return (
        <p>Items in cart: { count }</p>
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
            <div>Loading...</div>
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
                        <button onClick={ () => dispatch(productAdded(id)) }>Add to cart</button>
                    </li>
                )) }
            </ul>
        </>
    );
};
```

`useAppDispatch` is a typed version of `useDispatch`. The next section shows how to create it.

## Typing \{#typing\}

Only `app` knows the full state type, but the lower layers need typed hooks too. There are three ways to handle this.

| Approach | When to use it |
| --- | --- |
| No shared state type | The default choice with RTK 2 |
| Global types | You need access to the entire state, for example via `getState` in thunks |
| Root reducer in `shared` | Your reducers are lazy-loaded |

Selectors defined in `createSlice` already know which part of the state they need: `selectCartCount` accepts any state with a `cart` key. Plain `useSelector` can infer the rest, so `dispatch` is the only thing left to type:

```typescript title="src/shared/store/hooks.ts"
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';

export type TAppDispatch = ThunkDispatch<unknown, unknown, UnknownAction>;

export const useAppDispatch = useDispatch.withTypes<TAppDispatch>();
```

The trade-off is that TypeScript won't complain if you forget to add a reducer to the store. You'll only find out at runtime.

The `app` layer declares the types globally, and `shared` uses them without importing anything. This creates an implicit dependency between the layers, but these types rarely change, so it's seldom a problem in practice:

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

If you go with this approach, drop the `import type { TAppDispatch } from 'shared/store'` line from the examples below, since global types don't need to be imported.

`TRootState` exposes the entire application state to every layer. Don't use it as a shortcut to another slice's data, as in `state.cart.quantities`. Use that slice's selectors instead.

The root reducer lives in `shared` and knows nothing about individual Redux slices. Each one injects itself and extends the state type. See [Lazy-loading reducers](#lazy-loading) for an example.

## Async logic \{#async-logic\}

Keep a thunk next to the state it manages. If it involves several slices, move it up a layer. Checkout, for example, sends a request and clears the cart, so it belongs on the page:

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

`ordersApi` is defined [below](#rtk-query).

### RTK Query \{#rtk-query\}

Create one `createApi` instance per base URL, not one per resource. Tags only work within a single instance, so if orders and products lived in separate ones, creating an order wouldn't refresh the product list. Keep the shared instance in `shared/api` and add endpoints with `injectEndpoints`:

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

Endpoints go in `shared/api` as well, one file per resource:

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

If only one page or feature needs a request, you can move its `baseApi.injectEndpoints` call to the `api` segment of that slice.

The `tagTypes` list is shared across the entire app. If it gets too long, slices can add their own tags with `baseApi.enhanceEndpoints({ addTagTypes: [...] })`.

If you generate endpoints from an OpenAPI schema with `@rtk-query/codegen-openapi`, keep the output in `shared/api` too. Don't edit the generated files, since your changes will be lost the next time you run the generator. Use `enhanceEndpoints` in a separate file to add tags and other options.

**Note:** Don't copy RTK Query responses into your own Redux slices. You'd end up with two copies of the same data to keep in sync by hand. If a selector needs that data, use `endpoints.*.select()`, as shown in [Combining data from several slices](#combining-selectors).

### Auth token and 401 errors \{#auth-in-base-query\}

The token lives in `shared/auth`, so `shared/api` can read it with a regular selector, without needing the state type from `app`:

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

Keep the token check, or you'll end up in an infinite loop: once the cache is reset, the open page refetches without a token, gets another 401, and resets the cache again.

## Communication between slices \{#communication-between-slices\}

When two slices on the same layer need to work together, consider these options in order:

1. **Merge the slices** if they always change together.
2. **Move the logic up a layer.** Let a thunk in a page or feature dispatch actions from both slices, as `checkout` does.
3. **Connect them in `app`** using listener middleware.

### Combining data from several slices \{#combining-selectors\}

The cart holds the quantities, while prices live in the RTK Query cache. The page brings them together:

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

`selectProducts` picks only `data` from the cache entry. Otherwise, the list would be recalculated every time the request status changed.

`select()` only reads from the cache, so something still has to trigger the request. `useQuerySubscription` does just that and, unlike `useGetProductsQuery`, doesn't re-render the component when the request status changes:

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
            <button onClick={ () => dispatch(checkout(quantities)) }>Place order</button>
        </>
    );
};
```

### Reacting to actions from lower layers \{#reacting-to-lower-layers\}

The cart can clear itself once an order goes through. Handle the action from the lower layer in `extraReducers`, and remove `cartCleared` from `checkout`:

```typescript title="src/features/cart/model/cart-slice.ts"
import { ordersApi } from 'shared/api';

export const cartSlice = createSlice({
    // ...
    extraReducers: builder => {
        builder.addMatcher(ordersApi.endpoints.createOrder.matchFulfilled, () => initialState);
    },
});
```

### Resetting state on logout \{#reset-on-logout\}

If every Redux slice has to handle `sessionEnded` itself, sooner or later one of them won't, and the next user will see someone else's data. It's safer to reset everything at once in the root reducer:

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

The `api` key is kept on purpose, because RTK Query stores its internal state there. Clear the request cache separately with `resetApiState`, as shown in [Listener middleware](#listener-middleware).

### Listener middleware \{#listener-middleware\}

App-wide listeners belong in `app`. For example, this one clears the RTK Query cache on logout:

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

Make sure this middleware comes first in `configureStore`:

```typescript
middleware: getDefaultMiddleware => getDefaultMiddleware()
    .prepend(listenerMiddleware.middleware)
    .concat(baseApi.middleware),
```

If a listener belongs to a single slice, define it there and just register it in `app`. For example, the cart can send an analytics event:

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

**Note:** The same applies to `redux-saga` and `redux-observable`: keep sagas and epics in the `model` segment of their slices, and the root saga or epic in `app/store`.

## Lazy-loading reducers \{#lazy-loading\}

To load a reducer along with its page, move the root reducer to `shared` and let each Redux slice inject itself:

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

A few things to keep in mind:

- In `app/store/store.ts`, import `rootReducer` from `shared/store`.
- Remove `filtersSlice` from the page's public API, since `app` no longer needs it.
- Right after injection, `state.catalogFilters` is still undefined and stays that way until the next action. Read it through the selectors from `injectedSlice`, which fall back to the initial state.
- [State reset](#reset-on-logout) still belongs in `app`: wrap `rootReducer` from `shared/store` there.
- Export `ILazyLoadedSlices` from the public API of `shared/store`. Otherwise, `declare module` won't extend the state type, and TypeScript won't warn you.

RTK Query endpoints need no extra setup: they're injected as soon as their file is imported.

## See also \{#see-also\}

- [Redux Toolkit documentation](https://redux-toolkit.js.org/)
- [React Redux documentation](https://react-redux.js.org/)
- [Redux style guide](https://redux.js.org/style-guide/)
- [Code splitting in RTK Query](https://redux-toolkit.js.org/rtk-query/usage/code-splitting)
- [Setting up Redux Toolkit with Next.js](https://redux-toolkit.js.org/usage/nextjs)
