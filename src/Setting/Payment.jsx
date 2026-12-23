import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Receipt, ShoppingCart } from "lucide-react";
import { getMyOrders } from "../services/api";
import SettingsLayout from "../components/SettingsLayout";
import { LoadingState, ErrorMessage, EmptyState, Button } from "../components";
import "./Payment.css";

function Payment() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyOrders();
      setOrders(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load purchase history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  return (
    <SettingsLayout title="Payment" subtitle="Review your demo order history and manage checkout.">
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "20px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.05rem", margin: "0 0 4px" }}>Saved Cards & Checkout</h2>
            <p style={{ margin: 0, fontSize: "0.88rem" }}>
              Learnova runs in demonstration payment mode — no card numbers or CVV values are stored.
            </p>
          </div>
          <Button onClick={() => navigate("/checkout")}>
            <ShoppingCart size={16} />
            <span>Open Checkout</span>
          </Button>
        </div>

        <section>
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.1rem", marginBottom: "12px" }}>
            <Receipt size={18} color="var(--brand)" />
            <span>Order History</span>
          </h2>
          {loading ? (
            <LoadingState message="Loading orders..." />
          ) : error ? (
            <ErrorMessage message={error} onRetry={loadOrders} />
          ) : orders.length === 0 ? (
            <EmptyState
              title="No orders yet"
              message="Completed demo orders from checkout will appear here."
              actionLabel="Explore Courses"
              onAction={() => navigate("/explore")}
            />
          ) : (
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
                    <strong>{order.transactionRef || order._id}</strong>
                    <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                      {new Date(order.createdAt).toLocaleString()} • {order.items?.length || 0} course(s) •{" "}
                      <span style={{ textTransform: "capitalize" }}>{order.paymentMethod}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "0.78rem", fontWeight: 600, padding: "3px 10px", borderRadius: "9999px", background: "#dcfce7", color: "#15803d" }}>
                      {order.status} (demo)
                    </span>
                    <strong>${Number(order.total || 0).toFixed(2)}</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </SettingsLayout>
  );
}

export default Payment;
