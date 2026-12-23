import { useState, useEffect, useMemo, useCallback, createElement } from "react";
import { useNavigate } from "react-router-dom";
import {
  Trash2,
  Tag,
  CreditCard,
  Smartphone,
  Wallet,
  CheckCircle2,
  Info,
  ShoppingCart,
  Receipt,
} from "lucide-react";
import {
  getCart,
  removeFromCart,
  validateCoupon,
  completeCheckout,
  getMyOrders,
} from "../services/api";
import {
  Breadcrumbs,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
  TextInput,
  FormField,
  resolveImageUrl,
} from "../components";
import "./Payment_pay.css";

const TAX_RATE = 0.08;

const PAYMENT_METHODS = [
  { id: "card", label: "Credit / Debit Card", desc: "Simulated card checkout (no real charge)", icon: CreditCard },
  { id: "paypal", label: "PayPal", desc: "Simulated PayPal checkout (demo mode)", icon: Wallet },
  { id: "apple_pay", label: "Apple Pay", desc: "Simulated Apple Pay checkout (demo mode)", icon: Smartphone },
];

function Payment_pay() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, discount, label }
  const [couponBusy, setCouponBusy] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState("card");
  const [processing, setProcessing] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [completedOrder, setCompletedOrder] = useState(null);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cartRes, orderRes] = await Promise.all([
        getCart(),
        getMyOrders().catch(() => ({ data: [] })),
      ]);
      setCartItems(Array.isArray(cartRes?.data) ? cartRes.data.filter((i) => i.course) : []);
      setOrders(Array.isArray(orderRes?.data) ? orderRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load your cart.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const subtotal = useMemo(() => {
    return Math.round(
      cartItems.reduce((sum, item) => sum + (Number(item.course?.price) || 0), 0) * 100
    ) / 100;
  }, [cartItems]);

  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * TAX_RATE * 100) / 100;
  const total = Math.round((taxable + tax) * 100) / 100;

  const handleRemoveItem = async (courseId) => {
    setRemovingId(courseId);
    try {
      const res = await removeFromCart(courseId);
      setCartItems(Array.isArray(res?.data) ? res.data.filter((i) => i.course) : []);
      showNotice("success", "Course removed from cart.");
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not remove course.");
    } finally {
      setRemovingId(null);
    }
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    try {
      const res = await validateCoupon(couponInput.trim(), subtotal);
      if (res?.data) {
        setAppliedCoupon(res.data);
        showNotice("success", res.message || "Coupon applied!");
      }
    } catch (err) {
      setAppliedCoupon(null);
      showNotice("error", err.response?.data?.message || "Invalid coupon code.");
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    showNotice("info", "Coupon removed.");
  };

  const handleCompletePurchase = async () => {
    if (!cartItems.length) return;
    setProcessing(true);
    try {
      const res = await completeCheckout({
        paymentMethod,
        couponCode: appliedCoupon?.code || "",
      });
      if (res?.data?.order) {
        setCompletedOrder(res.data.order);
        setOrders((prev) => [res.data.order, ...prev]);
        setCartItems([]);
        setAppliedCoupon(null);
        setCouponInput("");
        showNotice("success", res.message || "Demo order completed!");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Checkout failed. Please retry.");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: "1200px", margin: "40px auto", padding: "0 20px" }}>
        <LoadingState message="Loading checkout..." />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "1200px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Checkout" }]} />

      <div style={{ marginBottom: "20px" }}>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.2rem)", marginBottom: "6px" }}>
          Checkout
        </h1>
        <p style={{ margin: 0 }}>
          Review your selected courses, apply a coupon, and complete your demonstration order.
        </p>
      </div>

      {/* Demo Payment Banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "12px 16px",
          borderRadius: "var(--radius-md)",
          background: "var(--brand-light)",
          border: "1px solid var(--brand)",
          color: "var(--text-primary)",
          fontSize: "0.9rem",
          marginBottom: "24px",
        }}
      >
        <Info size={18} color="var(--brand)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Demonstration Mode:</strong> No real financial transaction is performed and no card numbers or CVV values are collected or stored in MongoDB. Completing checkout creates a real demo <code>Order</code> and enrolls you in the selected courses.
        </span>
      </div>

      {error && (
        <div style={{ marginBottom: "20px" }}>
          <ErrorMessage message={error} onRetry={loadData} />
        </div>
      )}

      {/* Order Confirmation */}
      {completedOrder && (
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid #16a34a",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
            marginBottom: "28px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#15803d", marginBottom: "8px" }}>
            <CheckCircle2 size={24} />
            <h2 style={{ margin: 0, fontSize: "1.25rem", color: "#15803d" }}>
              Demo Order Completed!
            </h2>
          </div>
          <p style={{ marginBottom: "14px", fontSize: "0.94rem" }}>
            Reference: <strong>{completedOrder.transactionRef}</strong> • Total:{" "}
            <strong>${completedOrder.total}</strong> • You have been enrolled in{" "}
            <strong>{completedOrder.items?.length || 0}</strong> course(s).
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Button onClick={() => navigate("/my-learning")}>Go to My Learning</Button>
            <Button variant="secondary" onClick={() => navigate("/explore")}>
              Continue Exploring
            </Button>
          </div>
        </div>
      )}

      {/* Checkout Grid */}
      {cartItems.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={24} />}
          title="Your cart is empty"
          message="Browse courses and click Add to Cart or Buy Now to start checkout."
          actionLabel="Explore Courses"
          onAction={() => navigate("/explore")}
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.55fr) minmax(300px, 1fr)",
            gap: "24px",
            alignItems: "start",
          }}
        >
          {/* Left: Selected Courses & Payment Method */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <section
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <h2 style={{ fontSize: "1.15rem", marginBottom: "14px" }}>
                Selected Courses ({cartItems.length})
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {cartItems.map(({ course }) => (
                  <div
                    key={course._id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      paddingBottom: "12px",
                      borderBottom: "1px solid var(--border)",
                      flexWrap: "wrap",
                    }}
                  >
                    <img
                      src={resolveImageUrl(course.image)}
                      alt={course.title}
                      style={{
                        width: "96px",
                        height: "62px",
                        objectFit: "cover",
                        borderRadius: "var(--radius-sm)",
                        cursor: "pointer",
                      }}
                      onClick={() => navigate(`/courses/${course._id}`)}
                    />
                    <div style={{ flex: 1, minWidth: "180px" }}>
                      <div style={{ fontWeight: 600 }}>{course.title}</div>
                      <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                        {course.instructor?.name || "Learnova Expert"} • {course.level || "Beginner"}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: "1rem" }}>
                      {Number(course.price) === 0 ? "Free" : `$${course.price}`}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={removingId === course._id}
                      onClick={() => handleRemoveItem(course._id)}
                      aria-label={`Remove ${course.title}`}
                    >
                      <Trash2 size={15} color="#dc2626" />
                    </Button>
                  </div>
                ))}
              </div>
            </section>

            {/* Payment Method Selection */}
            <section
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <h2 style={{ fontSize: "1.15rem", marginBottom: "14px" }}>
                Payment Method (Demo)
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {PAYMENT_METHODS.map(({ id, label, desc, icon }) => {
                  const active = paymentMethod === id;
                  return (
                    <label
                      key={id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "14px 16px",
                        borderRadius: "var(--radius-md)",
                        border: `1px solid ${active ? "var(--brand)" : "var(--border)"}`,
                        background: active ? "var(--brand-light)" : "var(--bg-secondary)",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={id}
                        checked={active}
                        onChange={() => setPaymentMethod(id)}
                      />
                      {createElement(icon, { size: 20, color: "var(--brand)" })}
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>{label}</div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{desc}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right: Order Summary & Coupon */}
          <aside
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "22px",
              position: "sticky",
              top: "88px",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            <h2 style={{ fontSize: "1.15rem", margin: 0 }}>Order Summary</h2>

            {/* Coupon Form */}
            {appliedCoupon ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 12px",
                  borderRadius: "var(--radius-md)",
                  background: "#dcfce7",
                  color: "#15803d",
                  fontSize: "0.86rem",
                  fontWeight: 600,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <Tag size={15} />
                  {appliedCoupon.code} ({appliedCoupon.label})
                </span>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#b91c1c",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
                <FormField label="Coupon Code" hint="Demo codes: LEARN10, LEARNOVA20, WELCOME5">
                  <TextInput
                    placeholder="Enter coupon..."
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                  />
                </FormField>
                <Button type="submit" variant="secondary" loading={couponBusy} style={{ marginBottom: "22px" }}>
                  Apply
                </Button>
              </form>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.94rem", borderTop: "1px solid var(--border)", paddingTop: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-secondary)" }}>Subtotal</span>
                <strong>${subtotal.toFixed(2)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-secondary)" }}>Discount</span>
                <strong style={{ color: discount > 0 ? "#16a34a" : undefined }}>
                  -${discount.toFixed(2)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-secondary)" }}>Estimated Tax (8%)</span>
                <strong>${tax.toFixed(2)}</strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "1.15rem",
                  fontWeight: 800,
                  borderTop: "1px solid var(--border)",
                  paddingTop: "10px",
                  marginTop: "4px",
                }}
              >
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

            <Button size="lg" loading={processing} onClick={handleCompletePurchase}>
              Complete Demo Purchase
            </Button>
          </aside>
        </div>
      )}

      {/* Purchase History */}
      {orders.length > 0 && (
        <section style={{ marginTop: "36px" }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.2rem", marginBottom: "14px" }}>
            <Receipt size={20} color="var(--brand)" />
            <span>Purchase History</span>
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {orders.map((order) => (
              <div
                key={order._id}
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  padding: "14px 18px",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div>
                  <strong style={{ fontSize: "0.94rem" }}>{order.transactionRef || order._id}</strong>
                  <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    {new Date(order.createdAt).toLocaleString()} • {order.items?.length || 0} course(s) •{" "}
                    <span style={{ textTransform: "capitalize" }}>{order.paymentMethod}</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ fontSize: "0.78rem", fontWeight: 600, padding: "3px 10px", borderRadius: "9999px", background: "#dcfce7", color: "#15803d" }}>
                    {order.status} (demo)
                  </span>
                  <strong>${Number(order.total || 0).toFixed(2)}</strong>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default Payment_pay;
