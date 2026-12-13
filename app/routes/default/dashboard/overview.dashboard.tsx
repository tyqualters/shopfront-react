import { useState, useEffect } from "react";
import {
  Navigate,
  NavLink,
  useParams,
  useNavigate,
  useLocation,
  Link,
} from "react-router";
import { AuthWrapper } from "@/components/authwrapper";

interface UserSession {
  email: string;
  gravatar: string;
  uid: number;
}

interface Shop {
  id: number;
  name: string;
  oid: number;
}

interface Product {
  productId: string;
  productName: string;
  productPrice: string;
}

interface StoreSettings {
  public: boolean;
  enablePurchases: boolean;
  enableCname: boolean;
  cnameRecord: string;
}

type DashboardView = "shop" | "products" | "settings";

function Dashboard() {
  const { shopId: paramShopId, tab } = useParams<{
    shopId?: string;
    tab?: string;
  }>();
  const navigate = useNavigate();
  const location = useLocation();

  // Shared shop & session state accessible everywhere in Dashboard
  const activeShopId = paramShopId || "1";
  const [userSession, setUserSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  function getInitialView(
    pathname: string,
    hash: string,
    tab?: string,
  ): DashboardView {
    const normalizedHash = hash.replace(/^#\/?/, "").toLowerCase();
    const normalizedPath = pathname.toLowerCase();
    const target = normalizedHash || tab?.toLowerCase() || "";

    if (target.startsWith("products") || normalizedPath.endsWith("/products")) {
      return "products";
    }
    if (target.startsWith("settings") || normalizedPath.endsWith("/settings")) {
      return "settings";
    }
    if (target.startsWith("overview") || normalizedPath.endsWith("/overview")) {
      return "shop";
    }
    return "shop";
  }

  const [activeView, setActiveView] = useState<DashboardView>(() =>
    getInitialView(location.pathname, location.hash, tab),
  );

  // Shop view state
  const [shopName, setShopName] = useState<string>("Loading Shop...");
  const [shopError, setShopError] = useState(false);

  // Products view state
  const [products, setProducts] = useState<Product[]>([]);

  // Settings view state
  const [settings, setSettings] = useState<StoreSettings>({
    public: false,
    enablePurchases: false,
    enableCname: false,
    cnameRecord: "",
  });
  const [statusMessage, setStatusMessage] = useState("");

  // Lazy load avatar and user session data from /api/whoami
  useEffect(() => {
    fetch("/api/whoami")
      .then((res) => {
        if (!res.ok) throw new Error("Response nok");
        return res.json();
      })
      .then((data) => {
        setUserSession(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch user session", err);
        setLoading(false);
      });
  }, []);

  // Load shop info using activeShopId and .find() over data.shops
  useEffect(() => {
    if (!activeShopId) return;
    setShopError(false);
    setShopName("Loading Shop...");

    fetch(`/api/my-shops?shopId=${encodeURIComponent(activeShopId)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Response nok");
        return res.json();
      })
      .then((data) => {
        const shops: Shop[] = Array.isArray(data?.shops) ? data.shops : [];
        const matchedShop = shops.find(
          (shop) => String(shop.id) === String(activeShopId),
        );

        if (!matchedShop) {
          setShopError(true);
          setShopName("Shop Not Found");
          return;
        }

        setShopName(matchedShop.name || "My Shop");
      })
      .catch(() => {
        setShopError(true);
        setShopName("Shop Not Found");
      });
  }, [activeShopId]);

  // Load product info using activeShopId and .find() over data.shops
  useEffect(() => {
    if (!activeShopId) return;

    let shopId = encodeURIComponent(activeShopId);
    fetch(`/api/products?shopid=${shopId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Response nok");
        return res.json();
      })
      .then((data) => {
        const products: Product[] = Array.isArray(data?.products)
          ? data.products
          : [];

        setProducts(products);
      });
  }, [activeShopId]);

  // Load store settings
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch shop");
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        setSettings({
          public: Boolean(data.public),
          enablePurchases: Boolean(data.enablePurchases),
          enableCname: Boolean(data.enableCname),
          cnameRecord: data.cnameRecord ?? "",
        });
      })
      .catch(() => console.error("Failed to load settings"));
  }, []);

  const handleLogout = () => {
    fetch("/api/logout", { method: "GET" })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Logout failed: ${res.status}`);
        }
        navigate("/", { replace: true });
      })
      .catch((err) => {
        console.error("Failed to log out:", err);
      });
  };

  const handleDeleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.productId !== id));
    // I do really need to fix the endpoint names...
    // Full RESTful API should be CRUD at the same endpoint.
    // Refactoring is needed to achieve this.
    //fetch(`/api/products/${id}?shopId=${encodeURIComponent(activeShopId)}`, { method: 'DELETE' })
    fetch(
      `/api/delete-product?shopid=${encodeURIComponent(activeShopId)}&productid=${encodeURIComponent(id)}`,
      { method: "POST" },
    );
  };

  const handleSaveSettings = () => {
    fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...settings, shopId: activeShopId }),
    })
      .then((res) => {
        if (res.ok) {
          setStatusMessage("Settings saved successfully!");
        } else {
          setStatusMessage("Failed to save settings.");
        }
      })
      .catch(() => setStatusMessage("Failed to save settings."));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-200">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  return (
    <AuthWrapper fallback={<Navigate to="/login" replace />}>
      <div className="flex min-h-screen bg-base-200">
        {/* Always-Visible Sidebar Navigation */}
        <aside className="w-60 shrink-0 bg-base-100 text-base-content border-r border-base-200">
          <ul className="menu p-4 w-full min-h-full space-y-1">
            <li className="text-lg font-bold px-4 py-2 mb-2">Vender Shop</li>
            <li>
              <NavLink
                to={`/dashboard/${activeShopId}/overview`}
                onClick={() => setActiveView("shop")}
                className={() => (activeView === "shop" ? "active" : "")}
              >
                Shop Overview
              </NavLink>
            </li>
            <li>
              <NavLink
                to={`/dashboard/${activeShopId}/products`}
                onClick={() => setActiveView("products")}
                className={() => (activeView === "products" ? "active" : "")}
              >
                Products
              </NavLink>
            </li>
            <li>
              <NavLink
                to={`/dashboard/${activeShopId}/settings`}
                onClick={() => setActiveView("settings")}
                className={() => (activeView === "settings" ? "active" : "")}
              >
                Settings
              </NavLink>
            </li>
          </ul>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Navbar */}
          <header className="navbar bg-base-100 shadow-sm px-4">
            <div className="flex-1 flex items-center gap-3 px-2">
              <span className="badge badge-outline text-xs">
                Shop #{activeShopId}
              </span>
              <span className="text-sm font-medium truncate">{shopName}</span>
              <span className="text-sm opacity-60 hidden sm:inline">
                {userSession?.email}
              </span>
            </div>

            <div className="flex-none gap-2">
              <div className="dropdown dropdown-end">
                <div
                  tabIndex={0}
                  role="button"
                  className="btn btn-ghost btn-circle avatar"
                >
                  <div className="w-10 rounded-full bg-base-300">
                    <img
                      alt="User Avatar"
                      src={
                        userSession?.gravatar ||
                        "https://img.daisyui.com/images/stock/photo-1534528741775-53994a69daeb.webp"
                      }
                    />
                  </div>
                </div>
                <ul
                  tabIndex={0}
                  className="menu menu-sm dropdown-content mt-3 z-[1] p-2 shadow bg-base-100 rounded-box w-52"
                >
                  <li>
                    <button type="button" onClick={() => navigate("/")}>
                      Return home
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => handleLogout()}>
                      Logout
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </header>

          {/* Active View Content */}
          <main className="p-6">
            {activeView === "shop" && (
              <div className="flex flex-col items-center justify-center py-20 gap-2">
                <span className="text-xs uppercase tracking-wider opacity-60">
                  Shop ID: {activeShopId}
                </span>
                <h1
                  className={`text-4xl font-extrabold ${
                    shopError ? "text-error" : "text-base-content"
                  }`}
                >
                  {shopName}
                </h1>
              </div>
            )}

            {activeView === "products" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Products</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {products.map((product) => (
                    <div
                      key={product.productId}
                      className="card bg-base-100 shadow-sm border border-base-300 relative group overflow-hidden transition-all hover:shadow-md"
                    >
                      <div className="card-body">
                        <h3 className="card-title text-base">
                          {product.productName}
                        </h3>
                        <p className="text-primary font-semibold">
                          {product.productPrice}
                        </p>
                      </div>

                      {/* Hover Delete Action Overlay */}
                      <div className="absolute inset-0 bg-base-300/80 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product.productId)}
                          className="btn btn-error btn-sm"
                        >
                          Delete Product
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Empty Product Slot with '+' Sign */}
                  <div
                    onClick={() =>
                      navigate(
                        `/register-product?shopid=${encodeURIComponent(activeShopId)}`,
                      )
                    }
                    className="card bg-base-100 border-2 border-dashed border-base-300 hover:border-primary cursor-pointer flex items-center justify-center min-h-[140px] transition-colors group"
                  >
                    <div className="btn btn-circle btn-ghost group-hover:bg-primary group-hover:text-primary-content transition-colors">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-6 w-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                    </div>
                    <span className="text-sm font-medium mt-2 opacity-60">
                      Add New Product
                    </span>
                  </div>
                </div>
              </div>
            )}

            {activeView === "settings" && (
              <div className="card bg-base-100 shadow-sm max-w-2xl mx-auto">
                <div className="card-body space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="card-title text-xl">Store Settings</h2>
                    <span className="text-xs opacity-60">
                      {shopName} (#{activeShopId})
                    </span>
                  </div>

                  {statusMessage && (
                    <div className="alert alert-info text-sm py-2">
                      <span>{statusMessage}</span>
                    </div>
                  )}

                  {/* Toggles */}
                  <div className="form-control">
                    <Link
                      to={`/shop/${encodeURIComponent(activeShopId)}`}
                      className="link link-hover text-primary text-sm block"
                    >
                      View shop
                    </Link>
                    <label className="label cursor-pointer justify-between py-3 border-b border-base-200">
                      <span className="label-text font-medium">
                        Public Storefront
                      </span>
                      <input
                        type="checkbox"
                        className="toggle toggle-primary disabled cursor-not-allowed"
                        checked={settings.public || true} /*TODO: Change this*/
                        onChange={(e) =>
                          setSettings({ ...settings, public: e.target.checked })
                        }
                        disabled={true}
                        title="Unavailable"
                      />
                    </label>
                  </div>

                  <div className="form-control">
                    <label className="label cursor-pointer justify-between py-3 border-b border-base-200">
                      <span className="label-text font-medium">
                        Enable Purchases
                      </span>
                      <input
                        type="checkbox"
                        className="toggle toggle-primary disabled cursor-not-allowed"
                        checked={settings.enablePurchases}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            enablePurchases: e.target.checked,
                          })
                        }
                        disabled={true}
                        title="Unavailable"
                      />
                    </label>
                  </div>

                  <div className="form-control">
                    <label className="label cursor-pointer justify-between py-3 border-b border-base-200">
                      <span className="label-text font-medium">
                        Enable CNAME
                      </span>
                      <input
                        type="checkbox"
                        className="toggle toggle-primary disabled cursor-not-allowed"
                        checked={settings.enableCname}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            enableCname: e.target.checked,
                          })
                        }
                        disabled={true}
                        title="Unavailable"
                      />
                    </label>
                  </div>

                  {/* CNAME Input */}
                  <div className="form-control w-full space-y-2">
                    <label className="label font-medium">CNAME Record</label>
                    <input
                      type="text"
                      placeholder="e.g., shop.yourdomain.com"
                      className="input input-bordered w-full disabled cursor-not-allowed"
                      value={settings.cnameRecord}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          cnameRecord: e.target.value,
                        })
                      }
                      disabled={true}
                      title="Unavailable"
                    />
                  </div>

                  {/* Save Button */}
                  <div className="card-actions justify-end pt-4">
                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="btn btn-primary px-6 disabled cursor-not-allowed"
                      disabled={true}
                      title="Unavailable"
                    >
                      Save Settings
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </AuthWrapper>
  );
}

export default Dashboard;
