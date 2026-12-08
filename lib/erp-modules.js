
export const erpModules = [
  {
    id: "administration",
    name: "Administration",
    sections: [
      {
        id: "user-management",
        name: "User Management",
        items: [
          { name: "Users", href: "/dashboard/users" },
          { name: "Roles", href: "/dashboard/roles" },
          { name: "User Rights", href: "/dashboard/user-rights" },
        ],
      },
          {
        id: "settings",
        name: "Settings",
        items: [
          { name: "Company Settings", href: "/dashboard/settings" },
          { name: "Register Company", href: "/dashboard/register-company" },
          { name: "Transaction Auto Number", href: "/dashboard/transaction-auto-number" },
          { name: "Help & Support", href: "/dashboard/help-support" },
        ],
      },
      {
        id: "data-management",
        name: "Data Management",
        items: [
          { name: "Recycle Bin", href: "/dashboard/recycle-bin" },
        ],
      },
    ],
  },

  // INVENTORY
  {
    id: "inventory",
    name: "Inventory",
    sections: [
      {
        id: "item-management",
        name: "Item Management",
        items: [
          { name: "Products", href: "/dashboard/products" },
          { name: "Product Categories", href: "/dashboard/product-categories" },
          { name: "Units of Measure", href: "/dashboard/units-of-measure" },
        ],
      },
      {
        id: "warehouse-stock",
        name: "Warehouse & Stock",
        items: [
          { name: "Warehouses", href: "/dashboard/warehouses" },
          { name: "Stock", href: "/dashboard/stock" },
          { name: "Stock Adjustment", href: "/dashboard/stock-adjustment" },
          { name: "Items Ledger", href: "/dashboard/items-ledger" },
          { name: "Stock Report", href: "/dashboard/reports/stock" },
        ],
      },
      {
        id: "inventory-reports",
        name: "Reports",
        items: [
          { name: "Inventory Profit Margin", href: "/dashboard/reports/inventory-profit-margin" },
          { name: "Items Closing", href: "/dashboard/reports/items-closing" },
          { name: "Stock Movement", href: "/dashboard/reports/stock-movement" },
          { name: "Store Wise Closing Balance", href: "/dashboard/reports/store-wise-closing-balance" },
        ],
      },
    ],
  },


  // SALES
  {
    id: "sales",
    name: "Sales",
    sections: [
      {
        id: "customer-management",
        name: "Customer Define",
        items: [
          { name: "Customers", href: "/dashboard/customers" },
          { name: "Customer Balance", href: "/dashboard/customer-balance" },
          { name: "Customer Ledger", href: "/dashboard/customer-ledger" },
        ],
      },
      {
        id: "sales-processing",
        name: "Sales",
        items: [
          { name: "POS (Point of Sale)", href: "/dashboard/pos" },
          { name: "Sales Invoices", href: "/dashboard/sales-invoices" },
          { name: "Sales Payments", href: "/dashboard/sales-payments" },
          { name: "Sales Return", href: "/dashboard/sales-returns" },
        ],
      },
      {
        id: "sales-transactions",
        name: "Sales Transactions",
        items: [
          { name: "Sales Quotations", href: "/dashboard/sales-quotations" },
          { name: "Sales Orders", href: "/dashboard/sales-orders" },
          { name: "Pending Delivery Challans", href: "/dashboard/delivery-challans/pending" },
          { name: "Delivery Challans", href: "/dashboard/delivery-challans" },
        ],
      },
      {
        id: "sales-reports",
        name: "Sales Reports",
        items: [
          { name: "Sales Dashboard", href: "/dashboard/reports/sales" },
          { name: "Payment Report", href: "/dashboard/reports/payments" },
        ],
      },
    ],
  },

  // PURCHASES & PROCUREMENT
  {
    id: "purchase-procurement",
    name: "Purchases",
    sections: [
      {
        id: "vendors",
        name: "Vendor Define",
        items: [
          { name: "Vendors", href: "/dashboard/suppliers" },
          { name: "Supplier Balance", href: "/dashboard/supplier-balance" },
          { name: "Vendors Ledger", href: "/dashboard/supplier-ledger" },
        ],
      },
      {
        id: "purchase-requisition",
        name: "Purchase Requisition",
        items: [
          { name: "Purchase Requisitions", href: "/dashboard/purchase-requisitions" },
        ],
      },
      {
        id: "procurement",
        name: "Procurement",
        items: [
          { name: "Requisition for Procurement", href: "/dashboard/requisitions-for-procurement" },
          { name: "RFQ (Request for Quotation)", href: "/dashboard/rfqs" },
          { name: "Purchase Quotations", href: "/dashboard/purchase-quotations" },
        ],
      },
      {
        id: "purchase-orders",
        name: "Purchase Orders",
        items: [
          { name: "Purchase Orders", href: "/dashboard/purchase-orders" },
        ],
      },
      {
        id: "item-receipts",
        name: "Item Receipts",
        items: [
          { name: "Pending Item Receipt", href: "/dashboard/item-receipts/pending" },
          { name: "Item Receipts", href: "/dashboard/item-receipts" },
        ],
      },
      {
        id: "purchase-invoices",
        name: "Purchase Invoices",
        items: [
          { name: "Purchase Invoices", href: "/dashboard/purchase-invoices" },
        ],
      },
      {
        id: "supplier-payments",
        name: "Supplier Payments",
        items: [
          { name: "Supplier Payments", href: "/dashboard/purchase-payments" },
          { name: "Pay Bills", href: "/dashboard/purchase-payments" },
        ],
      },
   {
  id: "purchase-reports-section",
  name: "Purchase Reports",
  items: [
    { name: "Purchase Dashboard", href: "/dashboard/reports/purchases" },
    { name: "Purchase Order Detail", href: "/dashboard/purchase-order-detail" },
    {    name: "Daily Purchase Report",
  href: "/dashboard/daily-purchase-report",
},
    { name: "Purchase Summary Report", href: "/dashboard/purchase-summary-report" },
  ],
},
      {
        id: "purchase-workflow-forms",
        name: "Purchase Workflow",
        items: [
          { name: "Purchase Order", href: "/dashboard/purchase-workflow/purchase-orders" },
          { name: "Pending Items", href: "/dashboard/purchase-workflow/pending-items" },
          { name: "Item Receipt", href: "/dashboard/purchase-workflow/item-receipts" },
          { name: "Purchase Invoice", href: "/dashboard/purchase-workflow/purchase-invoices" },
        ],
      },
      {
        id: "payable-reports",
        name: "Payable Reports",
        items: [
          { name: "Supplier Balance", href: "/dashboard/supplier-balance" },
          { name: "Vendors Ledger", href: "/dashboard/supplier-ledger" },
        ],
      },
    ],
  },

  // ACCOUNTING
  {
    id: "accounting",
    name: "Accounting",
    sections: [
      {
        id: "accounts",
        name: "Accounts",
        items: [
          { name: "Chart of Accounts", href: "/dashboard/chart-of-accounts" },
          { name: "Journal Entries", href: "/dashboard/journal-entries" },
          { name: "Financial Ledger", href: "/dashboard/accounting/ledger" },
          { name: "Cash / Bank", href: "/dashboard/cash-bank" },
        ],
      },
      {
        id: "financial-reports",
        name: "Financial Reports",
        items: [
          { name: "Receivable", href: "/dashboard/receivable" },
          { name: "Payable", href: "/dashboard/payable" },
          { name: "Profit & Loss", href: "/dashboard/reports/profit-loss" },
          { name: "Balance Sheet", href: "/dashboard/reports/balance-sheet" },
        ],
      },
    ],
  },

    // HR & PAYROLL
  {
    id: "hr-payroll",
    name: "HR & Payroll",
    sections: [
      {
        id: "hr-management",
        name: "HR Management",
        items: [
          { name: "Leads", href: "/dashboard/hr/leads" },
          { name: "Employees", href: "/dashboard/employee-form" },
        { name: "Employee Attendance", href: "/dashboard/hr/leads/employee-attendance" },
        { name: "Salary JV", href: "/dashboard/hr/salary-jv" },
          { name: "Shift", href: "/dashboard/hr/shift-form" },
          { name: "Employee Advances", href: "/dashboard/hr/employee-advances" },
          { name: "Employee Loans", href: "/dashboard/hr/employee-loans" },
          { name: "Employess Departments", href: "/dashboard/hr/departments" },
       
                    
        ],
      },
      {
        id: "hr-reports",
        name: "HR Reports",
        items: [
          { name: "Employee Ledger", href: "/dashboard/hr/employee-ledger" },
        ],
      },
    ],
  },
  // HR SETUP
{
  id: "hr-setup",
  name: "HR Setup",
  sections: [
    {
      id: "hr-setup-forms",
      name: "HR Setup Forms",
      items: [
        {
          name: "Leave Application",
          href: "/dashboard/hr/leave-application",
        },
        {
          name: "Designations",
          href: "/dashboard/hr/designations",
        },
        {
          name: "HR Payment",
          href: "/dashboard/hr/payment",
        },
      ],
    },
  ],
},
  // REPORTS
  {
    id: "reports",
    name: "Reports",
    sections: [
      {
        id: "business-reports",
        name: "Business Reports",
        items: [
          { name: "Sales Dashboard", href: "/dashboard/reports/sales" },
          { name: "Purchase Dashboard", href: "/dashboard/reports/purchases" },
          { name: "Stock Report", href: "/dashboard/reports/stock" },
          { name: "Payment Report", href: "/dashboard/reports/payments" },
          { name: "Profit & Loss", href: "/dashboard/reports/profit-loss" },
          { name: "Balance Sheet", href: "/dashboard/reports/balance-sheet" },
          { name: "Daily Sales Report", href: "/dashboard/daily-sales" },
          { name: "Date Wise Sale Order Planning", href: "/dashboard/date-wise-sale-order-planning" },
          { name: "Month Wise Sale Report", href: "/dashboard/reports/month-wise-sale" },
          { name: "Sale Summary Report", href: "/dashboard/reports/sale-summary" },
          { name: "Customer Receivable Summary", href: "/dashboard/reports/customer-receivable-summary" },
          { name: "Customer Closing Report", href: "/dashboard/customer-closing-report" },
          { name: "Customer Ledger Report", href: "/dashboard/customer-ledger-report" },
          { name: "Transaction Wise Sale Report", href: "/dashboard/transaction-wise-sale-report" },
        ],
      },
      {
        id: "purchase-reports-list",
        name: "Purchase Reports",
        items: [
          { name: "Purchase Reports", href: "/dashboard/purchase-reports" },
          { name: "Receivable Summary Report", href: "/dashboard/reports/purchases/receivable-summary" },
          { name: "Purchase Order Detail", href: "/dashboard/purchase-order-detail" },
          { name: "Purchase Summary Report", href: "/dashboard/purchase-summary-report" },
        { name: "Daily Purchase Report", href: "/dashboard/daily-purchase-report" },
        { name: "Vendor Closing Report", href: "/dashboard/vendor-closing-report" },
        { name: "Daily Item Receipt Report", href: "/dashboard/daily-item-receipt-report" },
        { name: "Item Closing Report", href: "/dashboard/item-closing" },
        ],
      },
    ],
  },
];
