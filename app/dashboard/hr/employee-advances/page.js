
"use client";
import EmployeeVoucherForm from "@/components/hr/EmployeeVoucherForm";

export default function Page() {
  return (
    <EmployeeVoucherForm
      config={{
        title: "Employee Advances",
        api: "/api/hr/employee-advances",
        dateLabel: "Advance Date",
        typeLabel: "Advance Type",
        dueLabel: "Due Date",
        typeOptions: ["Salary Advance", "Emergency Advance"],
        amountCols: [{ key: "amount", label: "Advance Amount" }],
        showAccountingList: true,
      }}
    />
  );
}
