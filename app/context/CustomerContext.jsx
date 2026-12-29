"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getStateFromPincode } from "../../lib/indian-regions.mjs";

const CustomerContext = createContext(null);
const LOCATION_STORAGE_KEY = "sellersking-delivery-location";

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [deliveryLocation, setDeliveryLocation] = useState({ state: "", pincode: "" });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCATION_STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        const cleanPin = typeof saved.pincode === "string" ? saved.pincode.trim() : "";
        const cleanState = typeof saved.state === "string" ? saved.state.trim() : "";
        setDeliveryLocation({
          pincode: cleanPin,
          state: cleanState || (cleanPin ? getStateFromPincode(cleanPin) || "" : ""),
        });
      }
    } catch {}
  }, []);

  const updateDeliveryLocation = useCallback(({ state = "", pincode = "" }) => {
    const cleanPin = typeof pincode === "string" ? pincode.replace(/\D/g, "").slice(0, 6) : "";
    const detected = cleanPin.length === 6 ? getStateFromPincode(cleanPin) || "" : "";
    const nextState = (typeof state === "string" && state.trim()) || detected;
    const next = { state: nextState, pincode: cleanPin };
    setDeliveryLocation(next);
    try {
      if (next.state || next.pincode) {
        localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(LOCATION_STORAGE_KEY);
      }
    } catch {}
    return next;
  }, []);

  const clearDeliveryLocation = useCallback(() => {
    setDeliveryLocation({ state: "", pincode: "" });
    try {
      localStorage.removeItem(LOCATION_STORAGE_KEY);
    } catch {}
  }, []);

  const syncFromCustomer = useCallback((cust) => {
    if (!cust) return;
    const pin = typeof cust.pincode === "string" ? cust.pincode.trim() : "";
    const st = (typeof cust.state === "string" && cust.state.trim()) || (pin ? getStateFromPincode(pin) || "" : "");
    if (pin || st) {
      setDeliveryLocation(prev => {
        if (prev.pincode || prev.state) return prev;
        const next = { state: st, pincode: pin };
        try {
          localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/customer/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.customer) {
          setCustomer(data.customer);
          syncFromCustomer(data.customer);
        } else {
          setCustomer(null);
        }
      } else {
        setCustomer(null);
      }
    } catch {
      setCustomer(null);
    } finally {
      setIsLoading(false);
    }
  }, [syncFromCustomer]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (phone, password) => {
    const res = await fetch('/api/customer/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password })
    });
    const data = await res.json();
    if (res.ok && data.success && data.customer) {
      setCustomer(data.customer);
      const pin = data.customer.pincode || "";
      const st = data.customer.state || (pin ? getStateFromPincode(pin) || "" : "");
      if (pin || st) updateDeliveryLocation({ state: st, pincode: pin });
      return { success: true, customer: data.customer };
    }
    return { success: false, message: data.message || 'Login failed' };
  };

  const signup = async (phone, password, name, state, pincode, confirmPassword, address = "") => {
    const res = await fetch('/api/customer/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password, name, state, pincode, confirmPassword, address })
    });
    const data = await res.json();
    if (res.ok && data.success && data.customer) {
      setCustomer(data.customer);
      if (pincode || state) updateDeliveryLocation({ state, pincode });
      return { success: true, customer: data.customer };
    }
    return { success: false, message: data.message || 'Signup failed' };
  };

  const logout = async () => {
    try {
      await fetch('/api/customer/auth/logout', { method: 'POST' });
    } finally {
      setCustomer(null);
    }
  };

  return (
    <CustomerContext.Provider
      value={{
        customer,
        isLoading,
        isAuthenticated: !!customer,
        deliveryLocation,
        updateDeliveryLocation,
        clearDeliveryLocation,
        login,
        signup,
        logout,
        refreshCustomer: checkAuth
      }}
    >
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  const context = useContext(CustomerContext);
  if (!context) {
    throw new Error('useCustomer must be used within a CustomerProvider');
  }
  return context;
}
