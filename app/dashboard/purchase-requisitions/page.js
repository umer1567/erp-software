"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/* =========================================================
   STYLE CONSTANTS (same as Sales Invoices)
========================================================= */

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const readOnlyClass = `${inputClass} bg-slate-100 dark:bg-slate-800`;

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const indigoButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60";

const dangerButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300";

const thClass =
  "px-4 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

const today = () => {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const emptyItem = () => ({
  productId: "",
  description: "",
  itemBalance: "0",
  uom: "PCS",
  quantity: "1",
  memo: "",
});

const emptyForm = () => ({
  transactionDate: today(),
  status: "DRAFT",
  warehouseId: "",
  department: "",
  className: "",
  project: "",
  memo: "",
  referenceNumber: "",
});

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 3,
  });

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const toBoolean = (value) => {
  if (typeof value === "boolean") return value;

  if (typeof value === "number") return value === 1;

  if (typeof value === "string") {
    return ["true", "1", "yes", "on"].includes(value.toLowerCase().trim());
  }

  return false;
};

const statusClass = (status) => {
  const styles = {
    DRAFT:
      "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30",
    SUBMITTED:
      "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-500/30",
    APPROVED:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30",
    REJECTED:
      "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30",
  };

  return styles[status] || styles.DRAFT;
};

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusClass(
        status,
      )}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {status || "DRAFT"}
    </span>
  );
}

function Modal({ children, onClose, wide = false }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[94vh] w-full flex-col ${
          wide ? "max-w-5xl" : "max-w-xl"
        } overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
      >
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ title, subtitle, onClose, disabled = false }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900 sm:px-7">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>

        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        disabled={disabled}
        aria-label="Close dialog"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
      >
        ×
      </button>
    </div>
  );
}

function SectionHead({ number, tone = "blue", title, description }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    indigo:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  };

  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-extrabold ${tones[tone]}`}
      >
        {number}
      </span>
      <div>
        <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
    </div>
  );
}

export default function PurchaseRequisitionsPage() {
  const [requisitions, setRequisitions] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);

  const [rights, setRights] = useState({
    canView: false,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    canCreateRfq: false,
  });

  const [permissionLoading, setPermissionLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);

  const [form, setForm] = useState(emptyForm());
  const [items, setItems] = useState([emptyItem()]);

  // Quick-add item entry
  const [newItem, setNewItem] = useState(emptyItem());
  const [itemError, setItemError] = useState("");

  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("lines");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // RFQ creation state
  const [showRfqModal, setShowRfqModal] = useState(false);
  const [rfqSource, setRfqSource] = useState(null);
  const [rfqSuppliers, setRfqSuppliers] = useState([]);
  const [rfqSelectedSuppliers, setRfqSelectedSuppliers] = useState([]);
  const [rfqDate, setRfqDate] = useState(today());
  const [rfqStatus, setRfqStatus] = useState("DRAFT");
  const [rfqSaving, setRfqSaving] = useState(false);
  const [rfqLoading, setRfqLoading] = useState(false);

  /* -------------------------------------------------------------------------- */
  /* Data loading                                                               */
  /* -------------------------------------------------------------------------- */

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [reqRes, warehouseRes, productRes, unitRes] = await Promise.all([
        fetch("/api/purchase-requisitions", { cache: "no-store" }),
        fetch("/api/warehouses", { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/units-of-measure", { cache: "no-store" }),
      ]);

      const [reqData, warehouseData, productData, unitData] = await Promise.all(
        [reqRes.json(), warehouseRes.json(), productRes.json(), unitRes.json()],
      );

      if (!reqRes.ok) {
        throw new Error(reqData.message || "Failed to load requisitions.");
      }

      if (!warehouseRes.ok) {
        throw new Error(warehouseData.message || "Failed to load locations.");
      }

      if (!productRes.ok) {
        throw new Error(productData.message || "Failed to load products.");
      }

      setRequisitions(
        Array.isArray(reqData.requisitions) ? reqData.requisitions : [],
      );

      setWarehouses(
        Array.isArray(warehouseData)
          ? warehouseData
          : Array.isArray(warehouseData.warehouses)
            ? warehouseData.warehouses
            : [],
      );

      setProducts(
        Array.isArray(productData)
          ? productData
          : Array.isArray(productData.products)
            ? productData.products
            : [],
      );

      setUnits(
        unitRes.ok
          ? Array.isArray(unitData)
            ? unitData
            : Array.isArray(unitData.units)
              ? unitData.units
              : []
          : [],
      );
    } catch (err) {
      setError(err.message || "Unable to load the requisition workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  /* -------------------------------------------------------------------------- */
  /* Permission loading                                                        */
  /* -------------------------------------------------------------------------- */

  useEffect(() => {
    let active = true;

    async function loadPermissions() {
      try {
        const response = await fetch("/api/permissions/current", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to check permissions.");
        }

        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.permissions)
            ? data.permissions
            : [];

        const findPermission = (key) =>
          list.find(
            (item) => item.permission_key === key || item.permissionKey === key,
          );

        const requisitionPermission = findPermission("purchase_requisitions");

        const rfqPermission = findPermission("rfqs");

        if (!active) return;

        setRights({
          canView: toBoolean(
            requisitionPermission?.can_view ?? requisitionPermission?.canView,
          ),
          canCreate: toBoolean(
            requisitionPermission?.can_create ??
              requisitionPermission?.canCreate,
          ),
          canUpdate: toBoolean(
            requisitionPermission?.can_update ??
              requisitionPermission?.canUpdate,
          ),
          canDelete: toBoolean(
            requisitionPermission?.can_delete ??
              requisitionPermission?.canDelete,
          ),
          canCreateRfq: toBoolean(
            rfqPermission?.can_create ?? rfqPermission?.canCreate,
          ),
        });
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setPermissionLoading(false);
        }
      }
    }

    loadPermissions();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (permissionLoading || !rights.canView) return;

    let active = true;

    const load = async () => {
      if (!active) return;

      await fetchData();
    };

    const timeoutId = setTimeout(load, 0);

    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [permissionLoading, rights.canView, fetchData]);

  /* -------------------------------------------------------------------------- */
  /* Form helpers                                                               */
  /* -------------------------------------------------------------------------- */

  const updateForm = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const updateItem = (index, key, value) => {
    setItems((previous) =>
      previous.map((item, i) => {
        if (i !== index) return item;

        const updated = {
          ...item,
          [key]: value,
        };

        if (key === "productId") {
          const product = products.find(
            (p) => String(p.product_id) === String(value),
          );

          if (product) {
            updated.description = product.product_name || "";
            updated.uom = product.unit || "PCS";
          }
        }

        return updated;
      }),
    );
  };

  const updateNewItem = (key, value) => {
    setNewItem((previous) => ({
      ...previous,
      [key]: value,
    }));

    setItemError("");
  };

  const handleNewProductChange = (productId) => {
    const product = products.find(
      (p) => String(p.product_id) === String(productId),
    );

    setNewItem((previous) => ({
      ...previous,
      productId,
      description: product?.product_name || "",
      uom: product?.unit || previous.uom || "PCS",
    }));

    setItemError("");
  };

  const addItem = () => {
    if (!newItem.productId) {
      setItemError("Please select an item.");
      return;
    }

    const quantity = Number(newItem.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setItemError("Please enter a valid quantity greater than zero.");
      return;
    }

    const itemBalance = Number(newItem.itemBalance);

    if (!Number.isFinite(itemBalance) || itemBalance < 0) {
      setItemError("Item balance cannot be negative.");
      return;
    }

    setItems((previous) => [
      ...previous,
      {
        ...newItem,
        quantity: String(quantity),
        itemBalance: String(itemBalance),
      },
    ]);

    setNewItem(emptyItem());
    setItemError("");
  };

  const removeItem = (index) => {
    setItems((previous) =>
      previous.length > 1 ? previous.filter((_, i) => i !== index) : previous,
    );
  };

  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [items],
  );

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return requisitions;

    return requisitions.filter((item) =>
      [
        item.transaction_number,
        item.status,
        item.warehouse_name,
        item.department,
        item.class_name,
        item.project,
        item.reference_number,
        item.document_status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [requisitions, search]);

  const resetForm = () => {
    setForm(emptyForm());
    setItems([emptyItem()]);
    setEditingId(null);
    setShowForm(false);
    setSelected(null);
    setActiveTab("lines");
    setNewItem(emptyItem());
    setItemError("");
  };

  const startCreate = () => {
    if (!rights.canCreate) return;

    setForm(emptyForm());
    setItems([emptyItem()]);
    setEditingId(null);
    setSelected(null);
    setShowForm(true);
    setActiveTab("lines");
    setError("");
    setMessage("");
    setNewItem(emptyItem());
    setItemError("");
  };

  /* -------------------------------------------------------------------------- */
  /* View / Edit                                                                */
  /* -------------------------------------------------------------------------- */

  const openDetails = async (id, edit = false) => {
    if (edit && !rights.canUpdate) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/purchase-requisitions?id=${id}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load requisition.");
      }

      const record = data.requisition;

      if (!record) {
        throw new Error("Requisition record was not found.");
      }

      if (edit) {
        setForm({
          transactionDate: record.transaction_date
            ? String(record.transaction_date).slice(0, 10)
            : today(),
          status: record.status || "DRAFT",
          warehouseId: String(record.warehouse_id || ""),
          department: record.department || "",
          className: record.class_name || "",
          project: record.project || "",
          memo: record.memo || "",
          referenceNumber: record.reference_number || "",
        });

        setItems(
          (record.items || []).map((item) => ({
            productId: String(item.product_id || ""),
            description: item.item_description || "",
            itemBalance: String(item.item_balance ?? 0),
            uom: item.uom || "PCS",
            quantity: String(item.quantity ?? 1),
            memo: item.memo || "",
          })),
        );

        setEditingId(record.requisition_id);
        setShowForm(true);
        setSelected(record);
        setNewItem(emptyItem());
        setItemError("");
      } else {
        setSelected(record);
        setShowForm(false);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  /* -------------------------------------------------------------------------- */
  /* Save Purchase Requisition                                                  */
  /* -------------------------------------------------------------------------- */

  const saveRequisition = async (event) => {
    event.preventDefault();

    if (editingId ? !rights.canUpdate : !rights.canCreate) {
      return;
    }

    if (!form.warehouseId) {
      setError("Please select a location.");
      return;
    }

    if (
      items.some(
        (item) =>
          !item.productId ||
          !Number.isFinite(Number(item.quantity)) ||
          Number(item.quantity) <= 0,
      )
    ) {
      setError("Select a product and enter a valid quantity for every line.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        items: items.map((item) => ({
          productId: Number(item.productId),
          description: item.description,
          itemBalance: Number(item.itemBalance) || 0,
          uom: item.uom,
          quantity: Number(item.quantity),
          memo: item.memo,
        })),
      };

      const response = await fetch(
        editingId
          ? `/api/purchase-requisitions/${editingId}`
          : "/api/purchase-requisitions",
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save requisition.");
      }

      resetForm();

      await fetchData();

      setMessage(data.message || "Purchase requisition saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* -------------------------------------------------------------------------- */
  /* RFQ: Open modal from an approved Purchase Requisition                      */
  /* -------------------------------------------------------------------------- */

  const openRfqModal = async (requisition) => {
    if (!rights.canCreateRfq) {
      setError("You do not have permission to create Request for Quotations.");
      return;
    }

    if (requisition.status !== "APPROVED") {
      setError(
        "Only approved Purchase Requisitions can be converted into an RFQ.",
      );
      return;
    }

    setError("");
    setMessage("");
    setRfqLoading(true);

    try {
      const [requisitionResponse, supplierResponse] = await Promise.all([
        fetch(`/api/purchase-requisitions?id=${requisition.requisition_id}`, {
          cache: "no-store",
        }),
        fetch("/api/suppliers", { cache: "no-store" }),
      ]);

      const [requisitionData, supplierData] = await Promise.all([
        requisitionResponse.json(),
        supplierResponse.json(),
      ]);

      if (!requisitionResponse.ok) {
        throw new Error(
          requisitionData.message || "Unable to load requisition details.",
        );
      }

      if (!supplierResponse.ok) {
        throw new Error(supplierData.message || "Unable to load suppliers.");
      }

      const record = requisitionData.requisition;

      if (!record || record.status !== "APPROVED") {
        throw new Error("This requisition is not approved.");
      }

      if (!Array.isArray(record.items) || !record.items.length) {
        throw new Error("This requisition does not contain any items.");
      }

      const supplierList = Array.isArray(supplierData)
        ? supplierData
        : Array.isArray(supplierData.suppliers)
          ? supplierData.suppliers
          : Array.isArray(supplierData.vendors)
            ? supplierData.vendors
            : Array.isArray(supplierData.data)
              ? supplierData.data
              : [];

      const activeSuppliers = supplierList
        .map((supplier) => ({
          ...supplier,
          supplier_id:
            supplier.supplier_id ?? supplier.vendor_id ?? supplier.id,
          supplier_name:
            supplier.supplier_name ||
            supplier.vendor_name ||
            supplier.company_name ||
            supplier.name ||
            "",
        }))
        .filter((supplier) => {
          const active = supplier.is_active ?? supplier.active ?? true;

          return supplier.supplier_id && toBoolean(active);
        });

      if (!activeSuppliers.length) {
        console.error("Supplier API response:", supplierData);

        throw new Error(
          "No active suppliers found. Please check the Suppliers API and supplier records.",
        );
      }

      setRfqSource(record);
      setRfqSuppliers(activeSuppliers);
      setRfqSelectedSuppliers([]);
      setRfqDate(today());
      setRfqStatus("DRAFT");
      setShowRfqModal(true);
    } catch (err) {
      setError(err.message || "Unable to prepare RFQ.");
    } finally {
      setRfqLoading(false);
    }
  };

  /* -------------------------------------------------------------------------- */
  /* RFQ supplier selection                                                     */
  /* -------------------------------------------------------------------------- */

  const toggleRfqSupplier = (supplierId) => {
    if (rfqSaving) return;

    const id = Number(supplierId);

    setRfqSelectedSuppliers((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const selectAllRfqSuppliers = () => {
    if (rfqSaving) return;

    setRfqSelectedSuppliers(
      rfqSuppliers.map((supplier) => Number(supplier.supplier_id)),
    );
  };

  const clearRfqSuppliers = () => {
    if (rfqSaving) return;

    setRfqSelectedSuppliers([]);
  };

  /* -------------------------------------------------------------------------- */
  /* RFQ modal close                                                            */
  /* -------------------------------------------------------------------------- */

  const closeRfqModal = (force = false) => {
    if (rfqSaving && !force) return;

    setShowRfqModal(false);
    setRfqSource(null);
    setRfqSuppliers([]);
    setRfqSelectedSuppliers([]);
    setRfqDate(today());
    setRfqStatus("DRAFT");
  };

  /* -------------------------------------------------------------------------- */
  /* Create RFQ                                                                 */
  /* -------------------------------------------------------------------------- */

  const createRfqFromRequisition = async () => {
    if (!rights.canCreateRfq) {
      setError("You do not have permission to create RFQs.");
      return;
    }

    if (!rfqSource) {
      setError("Please select a Purchase Requisition.");
      return;
    }

    if (!rfqSelectedSuppliers.length) {
      setError("Please select at least one supplier.");
      return;
    }

    if (!rfqDate) {
      setError("Please select an RFQ date.");
      return;
    }

    if (rfqSource.status !== "APPROVED") {
      setError(
        "Only approved Purchase Requisitions can be converted into an RFQ.",
      );
      return;
    }

    const sourceItems = rfqSource.items || [];

    if (!sourceItems.length) {
      setError("The selected requisition has no items.");
      return;
    }

    const sourceNumber = rfqSource.transaction_number;

    setRfqSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        transactionDate: rfqDate,
        status: rfqStatus,

        project: rfqSource.project || "",

        referenceNumber: rfqSource.reference_number || sourceNumber || "",

        memo: [
          `Created automatically from Purchase Requisition ${sourceNumber}.`,
          rfqSource.memo || "",
        ]
          .filter(Boolean)
          .join("\n"),

        selectedItems: sourceItems.map((item) => ({
          sourceType: "PURCHASE_REQUISITION",
          sourceItemId: Number(item.requisition_item_id),
        })),

        supplierIds: rfqSelectedSuppliers,
      };

      const response = await fetch("/api/rfqs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create RFQ.");
      }

      const rfqNumber =
        data.rfq?.transactionNumber ||
        data.rfq?.transaction_number ||
        "Successfully created";

      // Force close because rfqSaving is still true here.
      closeRfqModal(true);

      setSelected(null);
      setShowForm(false);

      setMessage(
        `RFQ ${rfqNumber} has been created successfully from Purchase Requisition ${sourceNumber}. It is now available in RFQ History.`,
      );

      await fetchData();
    } catch (err) {
      setError(err.message || "Unable to create RFQ.");
    } finally {
      setRfqSaving(false);
    }
  };

  /* -------------------------------------------------------------------------- */
  /* Delete Purchase Requisition                                                */
  /* -------------------------------------------------------------------------- */

  const deleteRequisition = async (id) => {
    if (!rights.canDelete) return;

    if (!window.confirm("Delete this purchase requisition permanently?")) {
      return;
    }

    try {
      const response = await fetch(`/api/purchase-requisitions/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Delete failed.");
      }

      setSelected(null);

      setMessage(data.message || "Requisition deleted.");

      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  /* -------------------------------------------------------------------------- */
  /* PDF report                                                                 */
  /* -------------------------------------------------------------------------- */

  const downloadPDF = (record) => {
    if (!record) return;

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("PURCHASE REQUISITION", 14, 18);

    doc.setFontSize(10);

    doc.text(`Transaction No: ${record.transaction_number || "-"}`, 14, 30);

    doc.text(`Date: ${formatDate(record.transaction_date)}`, 14, 37);

    doc.text(`Status: ${record.status || "-"}`, 14, 44);

    doc.text(`Location: ${record.warehouse_name || "-"}`, 14, 51);

    doc.text(`Department: ${record.department || "-"}`, 14, 58);

    doc.text(`Class: ${record.class_name || "-"}`, 14, 65);

    doc.text(`Project: ${record.project || "-"}`, 14, 72);

    doc.text(`Reference: ${record.reference_number || "-"}`, 14, 79);

    autoTable(doc, {
      startY: 88,
      head: [["Item", "Description", "Balance", "UOM", "Quantity", "Memo"]],
      body: (record.items || []).map((item) => [
        item.sku || item.product_name || "-",
        item.item_description || item.product_name || "-",
        formatNumber(item.item_balance),
        item.uom || "-",
        formatNumber(item.quantity),
        item.memo || "-",
      ]),
      styles: {
        fontSize: 8,
        cellPadding: 3,
      },
      headStyles: {
        fillColor: [30, 64, 175],
      },
    });

    const finalY = doc.lastAutoTable?.finalY || 100;

    doc.text(
      `Memo: ${record.memo || "-"}`.slice(0, 180),
      14,
      Math.min(finalY + 12, 280),
    );

    doc.save(`${record.transaction_number || "Purchase-Requisition"}.pdf`);
  };

  /* -------------------------------------------------------------------------- */
  /* Print report                                                               */
  /* -------------------------------------------------------------------------- */

  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;",
        })[character],
    );
  }

  const printRecord = (record) => {
    if (!record) return;

    const popup = window.open("", "_blank", "width=900,height=700");

    if (!popup) {
      setError("Please allow pop-ups to print the requisition.");
      return;
    }

    const rows = (record.items || [])
      .map(
        (item) => `
                <tr>
                    <td>${escapeHtml(item.sku || item.product_name || "-")}</td>
                    <td>${escapeHtml(item.item_description || item.product_name || "-")}</td>
                    <td>${escapeHtml(formatNumber(item.item_balance))}</td>
                    <td>${escapeHtml(item.uom || "-")}</td>
                    <td>${escapeHtml(formatNumber(item.quantity))}</td>
                    <td>${escapeHtml(item.memo || "-")}</td>
                </tr>
            `,
      )
      .join("");

    popup.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Requisition ${escapeHtml(record.transaction_number)}</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        padding: 30px;
                        color: #111827;
                    }

                    h1 {
                        color: #1d4ed8;
                    }

                    .details {
                        display: grid;
                        grid-template-columns: 1fr 1fr 1fr;
                        gap: 15px;
                        margin: 25px 0;
                    }

                    .details div {
                        border: 1px solid #ddd;
                        padding: 12px;
                        border-radius: 8px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-top: 20px;
                    }

                    th, td {
                        border: 1px solid #ddd;
                        padding: 9px;
                        text-align: left;
                        font-size: 12px;
                    }

                    th {
                        background: #eff6ff;
                    }

                    @media print {
                        body {
                            padding: 0;
                        }
                    }
                </style>
            </head>
            <body>
                <h1>Purchase Requisition</h1>

                <p>
                    <strong>Transaction No:</strong>
                    ${escapeHtml(record.transaction_number)}
                </p>

                <div class="details">
                    <div>
                        <strong>Date</strong><br>
                        ${escapeHtml(formatDate(record.transaction_date))}
                    </div>

                    <div>
                        <strong>Status</strong><br>
                        ${escapeHtml(record.status)}
                    </div>

                    <div>
                        <strong>Location</strong><br>
                        ${escapeHtml(record.warehouse_name || "-")}
                    </div>

                    <div>
                        <strong>Department</strong><br>
                        ${escapeHtml(record.department || "-")}
                    </div>

                    <div>
                        <strong>Class</strong><br>
                        ${escapeHtml(record.class_name || "-")}
                    </div>

                    <div>
                        <strong>Project</strong><br>
                        ${escapeHtml(record.project || "-")}
                    </div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th>Description</th>
                            <th>Balance</th>
                            <th>UOM</th>
                            <th>Quantity</th>
                            <th>Memo</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${rows}
                    </tbody>
                </table>

                <p>
                    <strong>Reference:</strong>
                    ${escapeHtml(record.reference_number || "-")}
                </p>

                <p>
                    <strong>Memo:</strong>
                    ${escapeHtml(record.memo || "-")}
                </p>

                <script>
                    window.onload = () => window.print();
                <\/script>
            </body>
            </html>
        `);

    popup.document.close();
  };

  /* -------------------------------------------------------------------------- */
  /* Loading and permission screens                                             */
  /* -------------------------------------------------------------------------- */

  const accessDenied = (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
        <div className="text-5xl">🔒</div>

        <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
          Access Denied
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          You do not have permission to view Purchase Requisitions. Please
          contact your administrator if you need access.
        </p>
      </div>
    </div>
  );

  if (permissionLoading || loading) {
    if (permissionLoading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
            Checking permissions...
          </div>
        </div>
      );
    }

    if (!rights.canView) {
      return accessDenied;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
          Loading purchase requisitions...
        </div>
      </div>
    );
  }

  if (!rights.canView) {
    return accessDenied;
  }

  const tabs = [
    { id: "lines", label: "Transaction Lines" },
    { id: "related", label: "Related Transactions" },
    { id: "system", label: "System Information" },
    { id: "attachments", label: "Attachments" },
  ];

  const approvedCount = requisitions.filter(
    (r) => r.status === "APPROVED",
  ).length;
  const submittedCount = requisitions.filter(
    (r) => r.status === "SUBMITTED",
  ).length;

  /* -------------------------------------------------------------------------- */
  /* Main page                                                                  */
  /* -------------------------------------------------------------------------- */

  return (
    <div className={`purchase-requisitions-page min-h-screen space-y-6 text-slate-800 dark:text-slate-100 ${showForm ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 w-auto max-w-none" : "erp-listing-bg p-4 sm:p-6 lg:p-8 dark:bg-slate-950"}`}>
      <style jsx global>{`
        .purchase-requisitions-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .purchase-requisitions-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(30, 64, 175, 0.14),
              transparent 28rem
            ),
            #020617;
          color: #e2e8f0;
          color-scheme: dark;
        }

        .purchase-requisitions-page * {
          box-sizing: border-box;
        }

        .purchase-requisitions-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .purchase-requisitions-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .purchase-requisitions-page input,
        .purchase-requisitions-page select,
        .purchase-requisitions-page textarea {
          color: #1e293b;
          background-color: #fff;
        }

        .purchase-requisitions-page input[readonly] {
          background-color: #f1f5f9;
        }

        html[data-theme="dark"] .purchase-requisitions-page input,
        html[data-theme="dark"] .purchase-requisitions-page select,
        html[data-theme="dark"] .purchase-requisitions-page textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .purchase-requisitions-page input::placeholder,
        html[data-theme="dark"]
          .purchase-requisitions-page
          textarea::placeholder {
          color: #94a3b8;
        }

        .purchase-requisitions-page input:focus,
        .purchase-requisitions-page select:focus,
        .purchase-requisitions-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .purchase-requisitions-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .purchase-requisitions-page th {
          white-space: nowrap;
        }

        .purchase-requisitions-page tbody tr {
          transition: background-color 150ms ease;
        }

        .purchase-requisitions-page tbody tr:hover {
          background-color: #f8fafc;
        }

        html[data-theme="dark"] .purchase-requisitions-page tbody tr:hover {
          background-color: #1e293b;
        }
      `}</style>

      {/* PAGE HEADER */}
      {!showForm && !selected && (
        <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Purchase Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Purchase Requisitions
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Create and manage internal requests for goods before converting
              them into RFQs or Purchase Orders.
            </p>
          </div>

          {rights.canCreate && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startCreate}
                className={`${primaryButton} py-3`}
              >
                <span className="text-xl leading-none">+</span>
                New Requisition
              </button>
            </div>
          )}
        </div>
      )}

      {/* FEEDBACK */}
      {message && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span>✓ {message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Dismiss message"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold dark:bg-red-900/70">
            !
          </span>
          <div className="flex-1 pt-1">{error}</div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Create / Edit Form                                               */}
      {/* ---------------------------------------------------------------- */}

      {showForm && (
        <form
          onSubmit={saveRequisition}
          className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                {editingId ? "✎" : "+"}
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {editingId
                    ? "Edit Purchase Requisition"
                    : "Create Purchase Requisition"}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Enter the request details and required items.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingId && (
                <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                  Editing requisition
                </span>
              )}

              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className={secondaryButton}
              >
                Back to History
              </button>
            </div>
          </div>

          {/* 01 TRANSACTION INFORMATION */}
          <section>
            <SectionHead
              number="01"
              tone="blue"
              title="Transaction Information"
              description="General requisition information and organizational details."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className={labelClass}>Transaction Number</label>
                <input
                  readOnly
                  value={
                    editingId
                      ? selected?.transaction_number || "Existing requisition"
                      : "TO BE GENERATED"
                  }
                  className={`${readOnlyClass} font-bold text-blue-700 dark:text-sky-300`}
                />
              </div>

              <div>
                <label className={labelClass}>Transaction Date *</label>
                <input
                  type="date"
                  required
                  value={form.transactionDate}
                  onChange={(e) =>
                    updateForm("transactionDate", e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Status</label>
                <select
                  value={form.status}
                  onChange={(e) => updateForm("status", e.target.value)}
                  className={inputClass}
                >
                  {["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"].map(
                    (status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div>
                <label className={labelClass}>Subsidiary / Company</label>
                <input
                  readOnly
                  value="Current user's company"
                  className={readOnlyClass}
                />
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Company is assigned automatically from your login.
                </p>
              </div>

              <div>
                <label className={labelClass}>Department</label>
                <input
                  value={form.department}
                  onChange={(e) => updateForm("department", e.target.value)}
                  placeholder="Enter department"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>From Location *</label>
                <select
                  required
                  value={form.warehouseId}
                  onChange={(e) => updateForm("warehouseId", e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select location</option>

                  {warehouses
                    .filter((w) => w.is_active)
                    .map((w) => (
                      <option key={w.warehouse_id} value={w.warehouse_id}>
                        {w.warehouse_code} - {w.warehouse_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Class</label>
                <input
                  value={form.className}
                  onChange={(e) => updateForm("className", e.target.value)}
                  placeholder="Enter class"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Reference Number</label>
                <input
                  value={form.referenceNumber}
                  onChange={(e) =>
                    updateForm("referenceNumber", e.target.value)
                  }
                  placeholder="Optional reference"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Project</label>
                <input
                  value={form.project}
                  onChange={(e) => updateForm("project", e.target.value)}
                  placeholder="Enter project"
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <label className={labelClass}>Memo</label>
                <textarea
                  rows={3}
                  value={form.memo}
                  onChange={(e) => updateForm("memo", e.target.value)}
                  placeholder="Enter internal request notes..."
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 02 REQUISITION DETAILS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHead
              number="02"
              tone="indigo"
              title="Requisition Details"
              description="Add the items and quantities requested."
            />

            <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800">
              {tabs.map((tab) => (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`border-b-2 px-3 py-3 text-sm font-semibold transition ${
                    activeTab === tab.id
                      ? "border-blue-600 text-blue-700 dark:text-sky-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Transaction Lines */}
            {activeTab === "lines" && (
              <div className="space-y-4">
                {/* QUICK ADD BAR */}
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-6 lg:items-end">
                    <div className="col-span-2 lg:col-span-3">
                      <label className={labelClass}>Item / Product *</label>
                      <select
                        value={newItem.productId}
                        onChange={(e) => handleNewProductChange(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Select product</option>

                        {products
                          .filter((product) => product.is_active)
                          .map((product) => (
                            <option
                              key={product.product_id}
                              value={product.product_id}
                            >
                              {product.sku} - {product.product_name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelClass}>Quantity *</label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={newItem.quantity}
                        onChange={(e) =>
                          updateNewItem("quantity", e.target.value)
                        }
                        className={inputClass}
                        placeholder="Quantity"
                      />
                    </div>

                    <div>
                      <label className={labelClass}>UOM</label>
                      <select
                        value={newItem.uom}
                        onChange={(e) => updateNewItem("uom", e.target.value)}
                        className={inputClass}
                      >
                        {!units.some(
                          (unit) =>
                            unit.is_active && unit.unit_code === newItem.uom,
                        ) && <option value={newItem.uom}>{newItem.uom}</option>}

                        {units
                          .filter((unit) => unit.is_active)
                          .map((unit) => (
                            <option key={unit.unit_id} value={unit.unit_code}>
                              {unit.unit_code} - {unit.unit_name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelClass}>Balance</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={newItem.itemBalance}
                        onChange={(e) =>
                          updateNewItem("itemBalance", e.target.value)
                        }
                        className={inputClass}
                        placeholder="0"
                      />
                    </div>

                    <div className="col-span-2 lg:col-span-3">
                      <label className={labelClass}>Item Description</label>
                      <input
                        type="text"
                        value={newItem.description}
                        onChange={(e) =>
                          updateNewItem("description", e.target.value)
                        }
                        className={inputClass}
                        placeholder="Enter item description"
                      />
                    </div>

                    <div className="col-span-2 lg:col-span-2">
                      <label className={labelClass}>Line Memo</label>
                      <input
                        type="text"
                        value={newItem.memo}
                        onChange={(e) => updateNewItem("memo", e.target.value)}
                        className={inputClass}
                        placeholder="Optional memo"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={addItem}
                      className={`${primaryButton} col-span-2 h-[42px] lg:col-span-1`}
                    >
                      <span className="text-lg leading-none">+</span>
                      Add
                    </button>
                  </div>

                  {itemError && (
                    <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                      {itemError}
                    </p>
                  )}
                </div>

                {/* ITEMS TOOLBAR */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {items.length} item{items.length === 1 ? "" : "s"} added ·
                    Total quantity {formatNumber(totalQuantity)}
                  </p>

                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                    Pending Purchase Order / RFQ
                  </span>
                </div>

                {/* ITEMS TABLE */}
                <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800">
                      <tr>
                        {[
                          "Item Name",
                          "Item Description",
                          "Item Balance",
                          "UOM",
                          "Quantity",
                          "Memo",
                        ].map((heading) => (
                          <th key={heading} className={thClass}>
                            {heading}
                          </th>
                        ))}
                        <th className="px-4 py-3 text-center font-bold text-slate-500 dark:text-slate-300">
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((item, index) => (
                        <tr
                          key={index}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <td className="min-w-[230px] px-3 py-3">
                            <select
                              required
                              value={item.productId}
                              onChange={(e) =>
                                updateItem(index, "productId", e.target.value)
                              }
                              className={inputClass}
                            >
                              <option value="">Select item</option>

                              {products
                                .filter((product) => product.is_active)
                                .map((product) => (
                                  <option
                                    key={product.product_id}
                                    value={product.product_id}
                                  >
                                    {product.sku} - {product.product_name}
                                  </option>
                                ))}
                            </select>
                          </td>

                          <td className="min-w-[210px] px-3 py-3">
                            <input
                              value={item.description}
                              onChange={(e) =>
                                updateItem(index, "description", e.target.value)
                              }
                              className={inputClass}
                              placeholder="Description"
                            />
                          </td>

                          <td className="px-3 py-3">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.itemBalance}
                              onChange={(e) =>
                                updateItem(index, "itemBalance", e.target.value)
                              }
                              className={`${inputClass} min-w-[100px]`}
                            />
                          </td>

                          <td className="min-w-[140px] px-3 py-3">
                            <select
                              value={item.uom}
                              onChange={(e) =>
                                updateItem(index, "uom", e.target.value)
                              }
                              className={inputClass}
                            >
                              {!units.some(
                                (unit) =>
                                  unit.is_active && unit.unit_code === item.uom,
                              ) && <option value={item.uom}>{item.uom}</option>}

                              {units
                                .filter((unit) => unit.is_active)
                                .map((unit) => (
                                  <option
                                    key={unit.unit_id}
                                    value={unit.unit_code}
                                  >
                                    {unit.unit_code} - {unit.unit_name}
                                  </option>
                                ))}
                            </select>
                          </td>

                          <td className="px-3 py-3">
                            <input
                              required
                              type="number"
                              min="1"
                              step="any"
                              value={item.quantity}
                              onChange={(e) =>
                                updateItem(index, "quantity", e.target.value)
                              }
                              className={`${inputClass} min-w-[100px]`}
                            />
                          </td>

                          <td className="min-w-[180px] px-3 py-3">
                            <input
                              value={item.memo}
                              onChange={(e) =>
                                updateItem(index, "memo", e.target.value)
                              }
                              className={inputClass}
                              placeholder="Line memo"
                            />
                          </td>

                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => removeItem(index)}
                              disabled={items.length === 1}
                              className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/50"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}

                      {!items.length && (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                              +
                            </div>
                            <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                              No items added
                            </p>
                            <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                              Select a product above and click Add.
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Requested quantities are informational. Saving this
                  requisition does not change warehouse stock or accounting
                  balances.
                </p>
              </div>
            )}

            {/* Related Transactions */}
            {activeTab === "related" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-700 dark:bg-slate-800/70">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Related Transactions
                </h3>

                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  RFQs and Purchase Orders created from this requisition can be
                  tracked through their respective procurement history pages.
                </p>
              </div>
            )}

            {/* System Information */}
            {activeTab === "system" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  System-generated information is recorded automatically when
                  the requisition is saved.
                </p>

                <p className="mt-3 text-sm text-slate-700 dark:text-slate-200">
                  Created and updated timestamps and user IDs are stored in the
                  database.
                </p>
              </div>
            )}

            {/* Attachments */}
            {activeTab === "attachments" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-700 dark:bg-slate-800/70">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Attachments
                </h3>

                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  File upload and storage can be connected to the attachment
                  workflow.
                </p>
              </div>
            )}
          </section>

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fields marked with * are required.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className={`${primaryButton} min-w-[190px]`}
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Saving...
                  </>
                ) : (
                  <>
                    <span>✓</span>
                    {editingId ? "Save Changes" : "Save Requisition"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Selected Requisition Details                                    */}
      {/* ---------------------------------------------------------------- */}

      {!showForm && selected && (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-xl font-black text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                #
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {selected.transaction_number}
                </h2>
                <div className="mt-2">
                  <StatusBadge status={selected.status} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {rights.canUpdate && (
                <button
                  type="button"
                  onClick={() => openDetails(selected.requisition_id, true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                >
                  Edit
                </button>
              )}

              {selected.status === "APPROVED" && rights.canCreateRfq && (
                <button
                  type="button"
                  onClick={() => openRfqModal(selected)}
                  disabled={rfqLoading}
                  className={indigoButton}
                >
                  {rfqLoading ? "Preparing RFQ..." : "Create RFQ"}
                </button>
              )}

              <button
                type="button"
                onClick={() => printRecord(selected)}
                className={secondaryButton}
              >
                Print
              </button>

              <button
                type="button"
                onClick={() => downloadPDF(selected)}
                className={primaryButton}
              >
                Download PDF
              </button>

              {rights.canDelete && (
                <button
                  type="button"
                  onClick={() => deleteRequisition(selected.requisition_id)}
                  className={dangerButton}
                >
                  Delete
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
              >
                Back
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-3">
            {[
              ["Transaction Date", formatDate(selected.transaction_date)],
              ["Location", selected.warehouse_name || "-"],
              ["Department", selected.department || "-"],
              ["Class", selected.class_name || "-"],
              ["Project", selected.project || "-"],
              ["Reference Number", selected.reference_number || "-"],
              [
                "Document Status",
                selected.document_status || "Pending Purchase Order / RFQ",
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                  {label}
                </p>

                <p className="mt-2 font-bold text-slate-900 dark:text-white">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="px-5 pb-5 sm:px-7 sm:pb-7">
            <h3 className="mb-3 font-bold text-slate-900 dark:text-white">
              Transaction Lines
            </h3>

            <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {[
                      "Item",
                      "Description",
                      "Balance",
                      "UOM",
                      "Quantity",
                      "Memo",
                    ].map((heading) => (
                      <th key={heading} className={thClass}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selected.items || []).map((item) => (
                    <tr
                      key={item.requisition_item_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        {item.sku || item.product_name || "-"}
                      </td>
                      <td className="px-4 py-3">
                        {item.item_description || "-"}
                      </td>
                      <td className="px-4 py-3">
                        {formatNumber(item.item_balance)}
                      </td>
                      <td className="px-4 py-3">{item.uom || "-"}</td>
                      <td className="px-4 py-3 font-bold">
                        {formatNumber(item.quantity)}
                      </td>
                      <td className="px-4 py-3">{item.memo || "-"}</td>
                    </tr>
                  ))}

                  {!(selected.items || []).length && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-slate-500"
                      >
                        No items found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                Memo
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-200">
                {selected.memo || "-"}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Requisition History                                             */}
      {/* ---------------------------------------------------------------- */}

      {!showForm && !selected && (
        <>
          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Total Requisitions
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  #
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {requisitions.length.toLocaleString("en-PK")}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                All requisition records
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Approved
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  ✓
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">
                {approvedCount.toLocaleString("en-PK")}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Approved internal requests
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-900/70 dark:from-amber-950/50 dark:to-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Pending Review
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-xl text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                  !
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-amber-800 dark:text-amber-300">
                {submittedCount.toLocaleString("en-PK")}
              </p>
              <p className="mt-1 text-xs text-amber-700/70 dark:text-amber-400">
                Submitted for review
              </p>
            </div>
          </div>

          {/* REGISTER */}
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Requisition History
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Search, review, edit, and report internal purchase requests.
                </p>
              </div>

              <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                {filtered.length} records
              </span>
            </div>

            <div className="flex flex-col gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:px-6">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search transaction, location, department, status..."
                className={`${inputClass} flex-1`}
                aria-label="Search requisitions"
              />

              <button
                type="button"
                onClick={fetchData}
                disabled={loading}
                className={secondaryButton}
              >
                <span className={loading ? "inline-block animate-spin" : ""}>
                  ↻
                </span>
                {loading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="w-full overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {[
                      "Trandate",
                      "Transaction Number",
                      "Location Name",
                      "Status",
                      "Created From",
                      "Department",
                      "Class",
                      "Document Status",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300"
                      >
                        {heading}
                      </th>
                    ))}
                    <th className="px-5 py-4 text-center font-bold text-slate-500 dark:text-slate-300">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((record) => (
                    <tr
                      key={record.requisition_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {formatDate(record.transaction_date)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <button
                          type="button"
                          onClick={() => openDetails(record.requisition_id)}
                          className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                        >
                          {record.transaction_number}
                        </button>
                        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                          ID: {record.requisition_id}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {record.warehouse_name || "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <StatusBadge status={record.status} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {record.reference_number || "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {record.department || "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {record.class_name || "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {record.document_status ||
                          "Pending Purchase Order / RFQ"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => openDetails(record.requisition_id)}
                            className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                          >
                            View
                          </button>

                          {rights.canUpdate && (
                            <button
                              type="button"
                              onClick={() =>
                                openDetails(record.requisition_id, true)
                              }
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                            >
                              Edit
                            </button>
                          )}

                          {record.status === "APPROVED" &&
                            rights.canCreateRfq && (
                              <button
                                type="button"
                                onClick={() => openRfqModal(record)}
                                disabled={rfqLoading}
                                className="whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                              >
                                Create RFQ
                              </button>
                            )}

                          {rights.canDelete && (
                            <button
                              type="button"
                              onClick={() =>
                                deleteRequisition(record.requisition_id)
                              }
                              className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {!filtered.length && (
                    <tr>
                      <td colSpan={9} className="px-6 py-16 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          ▤
                        </div>
                        <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                          No requisitions found
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {search
                            ? "Try a different search term."
                            : "Create your first purchase requisition to get started."}
                        </p>

                        {!search && rights.canCreate && (
                          <button
                            type="button"
                            onClick={startCreate}
                            className={`${primaryButton} mt-4`}
                          >
                            + New Requisition
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
              <span>
                Showing {filtered.length} of {requisitions.length} requisitions
              </span>
              <span>Purchase Management</span>
            </div>
          </section>
        </>
      )}

      {/* ================================================================== */}
      {/* CREATE RFQ MODAL                                                   */}
      {/* ================================================================== */}

      {showRfqModal && rfqSource && (
        <Modal wide onClose={() => closeRfqModal()}>
          <ModalHeader
            title="Create Request for Quotation"
            subtitle="Convert an approved Purchase Requisition into an RFQ."
            onClose={() => closeRfqModal()}
            disabled={rfqSaving}
          />

          <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7">
            {/* Source Requisition */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                    Source Purchase Requisition
                  </p>

                  <h3 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                    {rfqSource.transaction_number}
                  </h3>
                </div>

                <StatusBadge status={rfqSource.status} />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Requisition Date
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {formatDate(rfqSource.transaction_date)}
                  </p>
                </div>

                <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Requested Items
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {(rfqSource.items || []).length} Lines
                  </p>
                </div>

                <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Location
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {rfqSource.warehouse_name || "-"}
                  </p>
                </div>
              </div>
            </div>

            {/* RFQ Information */}
            <section>
              <SectionHead
                number="01"
                tone="blue"
                title="RFQ Information"
                description="Date, status, and project for the new RFQ."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>RFQ Transaction Number</label>
                  <input
                    readOnly
                    value="TO BE GENERATED"
                    className={`${readOnlyClass} font-bold text-indigo-700 dark:text-indigo-300`}
                  />
                </div>

                <div>
                  <label className={labelClass}>RFQ Date *</label>
                  <input
                    type="date"
                    required
                    value={rfqDate}
                    max="9999-12-31"
                    disabled={rfqSaving}
                    onChange={(e) => setRfqDate(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Initial Status *</label>
                  <select
                    required
                    value={rfqStatus}
                    disabled={rfqSaving}
                    onChange={(e) => setRfqStatus(e.target.value)}
                    className={inputClass}
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="SENT">SENT</option>
                    <option value="PARTIALLY_RECEIVED">
                      PARTIALLY RECEIVED
                    </option>
                    <option value="RECEIVED">RECEIVED</option>
                    <option value="CLOSED">CLOSED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Project</label>
                  <input
                    readOnly
                    value={rfqSource.project || "-"}
                    className={readOnlyClass}
                  />
                </div>
              </div>
            </section>

            {/* Items to be transferred */}
            <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
              <SectionHead
                number="02"
                tone="indigo"
                title="Requisition Items"
                description="All approved requisition lines will be transferred to this RFQ."
              />

              <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      {["Item", "Description", "UOM", "Requested Quantity"].map(
                        (heading) => (
                          <th key={heading} className={thClass}>
                            {heading}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(rfqSource.items || []).map((item) => (
                      <tr key={item.requisition_item_id}>
                        <td className="px-4 py-3 font-semibold">
                          {item.sku || item.product_name || "-"}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {item.item_description || item.product_name || "-"}
                        </td>
                        <td className="px-4 py-3">{item.uom || "-"}</td>
                        <td className="px-4 py-3 font-bold">
                          {formatNumber(item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Supplier Selection */}
            <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-sm font-extrabold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    03
                  </span>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      Select Suppliers
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select the suppliers who should receive this RFQ.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={selectAllRfqSuppliers}
                    disabled={rfqSaving || !rfqSuppliers.length}
                    className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                  >
                    Select All
                  </button>

                  <button
                    type="button"
                    onClick={clearRfqSuppliers}
                    disabled={rfqSaving || !rfqSelectedSuppliers.length}
                    className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    Clear Selection
                  </button>
                </div>
              </div>

              <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/70">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Selected Suppliers
                </span>

                <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-extrabold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {rfqSelectedSuppliers.length} / {rfqSuppliers.length}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {rfqSuppliers.map((supplier) => {
                  const supplierId = Number(supplier.supplier_id);

                  const checked = rfqSelectedSuppliers.includes(supplierId);

                  const supplierName =
                    supplier.supplier_name ||
                    supplier.name ||
                    supplier.company_name ||
                    supplier.vendor_name ||
                    `Supplier #${supplierId}`;

                  return (
                    <label
                      key={supplierId}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                        checked
                          ? "border-blue-400 bg-blue-50 dark:border-blue-700 dark:bg-blue-950/40"
                          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-500"
                      } ${rfqSaving ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={rfqSaving}
                        onChange={() => toggleRfqSupplier(supplierId)}
                        className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                      />

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">
                          {supplierName}
                        </span>

                        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                          {supplier.supplier_code ||
                            supplier.code ||
                            `Supplier ID: ${supplierId}`}
                        </span>
                      </span>

                      {checked && (
                        <span className="font-bold text-blue-600 dark:text-blue-300">
                          ✓
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>

              {!rfqSuppliers.length && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                  No active suppliers are available.
                </div>
              )}
            </section>

            {/* Conversion information */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                RFQ Conversion Information
              </p>

              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                This operation creates a new RFQ using the selected initial
                status, transfers the selected requisition items, and adds the
                selected suppliers as invited vendors. The original Purchase
                Requisition remains unchanged.
              </p>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {rfqSelectedSuppliers.length} supplier(s) selected
            </p>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => closeRfqModal()}
                disabled={rfqSaving}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={createRfqFromRequisition}
                disabled={
                  rfqSaving ||
                  !rfqSelectedSuppliers.length ||
                  !rfqDate ||
                  !rfqSource.items?.length
                }
                className={`${primaryButton} min-w-[160px]`}
              >
                {rfqSaving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Creating RFQ...
                  </>
                ) : (
                  <>
                    <span>✓</span>
                    Create RFQ
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
