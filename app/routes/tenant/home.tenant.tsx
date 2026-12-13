import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import {
  BsCart3,
  BsCartPlus,
  BsDash,
  BsPlus,
  BsTrash,
  BsX,
} from "react-icons/bs";

interface Shop {
  id: number | string;
  name: string;
  oid?: number;
}

interface Product {
  productId: string;
  productName: string;
  productPrice: string;
}

interface CartItem {
  product: Product;
  quantity: number;
}

function parsePriceToCents(price: string): number {
  const cleaned = Number(String(price).replace(/[^0-9.-]+/g, ""));
  if (Number.isNaN(cleaned)) return 0;
  return Math.round(cleaned * 100);
}

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function ShopHome() {
  const { shopId } = useParams<{ shopId: string }>();

  const [shopName, setShopName] = useState<string>("Loading Shop...");
  const [shopError, setShopError] = useState<boolean>(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [checkoutComplete, setCheckoutComplete] = useState<boolean>(false);

  useEffect(() => {
    if (!shopId) {
      setShopError(true);
      setShopName("Shop Not Found");
      setProducts([]);
      setLoadingProducts(false);
      setProductsError("Missing shop ID.");
      return;
    }

    const controller = new AbortController();
    const encodedId = encodeURIComponent(shopId);

    setCart([]);
    setIsCartOpen(false);
    setCheckoutComplete(false);

    // 1. Load shop info from /api/my-shops
    setShopError(false);
    setShopName("Loading Shop...");

    fetch(`/api/my-shops?shopid=${encodedId}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Response nok");
        return res.json();
      })
      .then((data) => {
        const shops: Shop[] = Array.isArray(data?.shops) ? data.shops : [];
        const matchedShop = shops.find(
          (shop) => String(shop.id) === String(shopId),
        );

        if (!matchedShop) {
          setShopError(true);
          setShopName("Shop Not Found");
          return;
        }

        setShopName(matchedShop.name || "My Shop");
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setShopError(true);
        setShopName("Shop Not Found");
        console.error("Failed to fetch shop:", err);
      });

    // 2. Load products from /api/products?shopid=...
    setLoadingProducts(true);
    setProductsError(null);

    fetch(`/api/products?shopid=${encodedId}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Response nok");
        return res.json();
      })
      .then((data) => {
        const list: Product[] = Array.isArray(data?.products)
          ? data.products
          : [];
        setProducts(list);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setProductsError("Failed to load products.");
        console.error("Failed to fetch products:", err);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingProducts(false);
        }
      });

    return () => controller.abort();
  }, [shopId]);

  const totalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const subtotalCents = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum + parsePriceToCents(item.product.productPrice) * item.quantity,
        0,
      ),
    [cart],
  );

  function addToCart(product: Product) {
    setCheckoutComplete(false);
    setCart((prev) => {
      const existing = prev.find(
        (entry) => entry.product.productId === product.productId,
      );
      if (existing) {
        return prev.map((entry) =>
          entry.product.productId === product.productId
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQuantity(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.product.productId === productId
            ? { ...entry, quantity: entry.quantity + delta }
            : entry,
        )
        .filter((entry) => entry.quantity > 0),
    );
  }

  function removeItem(productId: string) {
    setCart((prev) =>
      prev.filter((entry) => entry.product.productId !== productId),
    );
  }

  function handleCheckout() {
    if (cart.length === 0) return;
    setCart([]);
    setIsCartOpen(false);
    setCheckoutComplete(true);
  }

  return (
    <div className="min-h-screen bg-base-200 text-base-content">
      {/* Top Bar */}
      <header className="navbar sticky top-0 z-10 bg-base-100 shadow-sm px-4 border-b border-base-200">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
          <div className="flex flex-col">
            <span className="badge badge-outline text-xs mb-1">
              Shop #{shopId}
            </span>
            <h1
              className={`text-xl font-bold ${
                shopError ? "text-error" : "text-base-content"
              }`}
            >
              {shopName}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="btn btn-neutral btn-sm sm:btn-md gap-2"
            aria-label={`Open cart with ${totalCount} items`}
          >
            <BsCart3 className="h-4 w-4" aria-hidden="true" />
            <span>Cart</span>
            <span className="badge badge-primary badge-sm">{totalCount}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-8">
        {checkoutComplete && (
          <div className="alert alert-success mb-6 flex items-center justify-between text-sm">
            <span>
              Order placed for <strong>{shopName}</strong> (#{shopId}). Thank
              you!
            </span>
            <button
              type="button"
              onClick={() => setCheckoutComplete(false)}
              className="btn btn-ghost btn-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loadingProducts && (
          <div className="flex items-center gap-2 text-sm opacity-70">
            <span className="loading loading-spinner loading-sm text-primary"></span>
            <span>Loading products...</span>
          </div>
        )}

        {productsError && (
          <div role="alert" className="alert alert-error text-sm">
            <span>{productsError}</span>
          </div>
        )}

        {!loadingProducts && !productsError && products.length === 0 && (
          <p className="text-sm opacity-70">
            No products available in this shop.
          </p>
        )}

        {!loadingProducts && !productsError && products.length > 0 && (
          <section
            aria-label="Products"
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {products.map((product) => {
              const inCart = cart.find(
                (c) => c.product.productId === product.productId,
              );
              return (
                <article
                  key={product.productId}
                  className="card bg-base-100 shadow-sm border border-base-300 transition-all hover:shadow-md"
                >
                  <div className="card-body justify-between">
                    <div>
                      <h2 className="card-title text-lg">
                        {product.productName}
                      </h2>
                      <p className="mt-2 text-base font-semibold text-primary">
                        {product.productPrice}
                      </p>
                    </div>

                    <div className="card-actions mt-5 items-center justify-between border-t border-base-200 pt-3">
                      <span className="text-xs opacity-60">
                        {inCart ? `${inCart.quantity} in cart` : "Available"}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="btn btn-primary btn-sm gap-1.5"
                      >
                        <BsCartPlus className="h-4 w-4" aria-hidden="true" />
                        <span>Buy</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Cart Modal */}
      {isCartOpen && (
        <div
          className="modal modal-open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-modal-title"
          onClick={() => setIsCartOpen(false)}
        >
          <div
            className="modal-box bg-base-100 text-base-content border border-base-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-base-200 pb-4">
              <h2
                id="cart-modal-title"
                className="flex items-center gap-2 text-lg font-bold"
              >
                <BsCart3 className="h-5 w-5 text-primary" aria-hidden="true" />
                <span>Your Cart ({totalCount})</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="Close cart"
                className="btn btn-ghost btn-sm btn-square"
              >
                <BsX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="py-10 text-center text-sm opacity-70">
                Your cart is empty. Click <strong>Buy</strong> on a product to
                add it.
              </div>
            ) : (
              <>
                <ul className="max-h-80 divide-y divide-base-200 overflow-y-auto py-2">
                  {cart.map(({ product, quantity }) => {
                    const unitCents = parsePriceToCents(product.productPrice);
                    return (
                      <li
                        key={product.productId}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {product.productName}
                          </p>
                          <p className="text-xs opacity-60">
                            {product.productPrice} each · Subtotal{" "}
                            {formatCents(unitCents * quantity)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(product.productId, -1)
                            }
                            aria-label={`Decrease quantity of ${product.productName}`}
                            className="btn btn-outline btn-xs h-7 w-7 p-0"
                          >
                            <BsDash
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                          <span className="w-6 text-center text-sm font-medium">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(product.productId, 1)}
                            aria-label={`Increase quantity of ${product.productName}`}
                            className="btn btn-outline btn-xs h-7 w-7 p-0"
                          >
                            <BsPlus
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(product.productId)}
                            aria-label={`Remove ${product.productName}`}
                            className="btn btn-error btn-ghost btn-xs btn-square ml-1"
                          >
                            <BsTrash
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 border-t border-base-200 pt-4">
                  <div className="flex items-center justify-between text-base font-bold">
                    <span>Total</span>
                    <span className="text-primary">
                      {formatCents(subtotalCents)}
                    </span>
                  </div>

                  <div className="modal-action mt-4">
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(false)}
                      className="btn btn-ghost btn-sm"
                    >
                      Continue Shopping
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckout}
                      className="btn btn-primary btn-sm px-5 gap-1.5"
                    >
                      <BsCart3 className="h-4 w-4" aria-hidden="true" />
                      <span>Checkout</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
