"use client";
import EmployeeVoucherForm from "@/components/hr/EmployeeVoucherForm";

export default function Page() {
  return (
    <EmployeeVoucherForm
      config={{
        title: "Employee Loans",
        api: "/api/hr/employee-loans",
        balanceType: "loan",
        dateLabel: "Loan Date",
        typeLabel: "Loan Type",
        dueLabel: "Deduction Start Date",
        typeOptions: ["Personal Loan", "Emergency Loan"],
        amountCols: [
          { key: "totalLoanAmount", label: "Total Loan Amount" },
          { key: "perMonthAmount", label: "Per Month Amount" },
        ],
      }}
    />
  );
}