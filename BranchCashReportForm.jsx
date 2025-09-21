import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  Box,
  Button,
  TextField,
  Typography,
  Divider,
  Grid,
  Alert,
  Tooltip,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  CircularProgress,
  ThemeProvider,
  createTheme,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAuth } from "../context/AuthContext.jsx";
import { useSnackbar } from "notistack";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import logger from "../utils/logger";
import debounce from "lodash/debounce";

// Define field arrays for better organization and reusability
const cashCollectionFields = [
  {
    label: "Customer Deposits",
    field: "customerDeposits",
    type: "number",
    tooltip: "Total deposits from customers.",
  },
  {
    label: "Loan Repayments (Program Loans)",
    field: "loanRepaymentsProgram",
    type: "number",
    tooltip: "Repayments for program-based loans.",
  },
  {
    label: "Loan Repayments (Business Loans)",
    field: "loanRepaymentsBusiness",
    type: "number",
    tooltip: "Repayments for business loans.",
  },
  {
    label: "Loan Repayments (Written-Off Loans)",
    field: "loanRepaymentsWrittenOff",
    type: "number",
    tooltip: "Repayments for previously written-off loans.",
  },
  {
    label: "Service Fees",
    field: "serviceFees",
    type: "number",
    tooltip: "Fees collected for services.",
  },
  {
    label: "Other Collections",
    field: "otherCollections",
    type: "number",
    tooltip: "Any other cash inflows.",
  },
];

const cashDisbursementFields = [
  {
    label: "Cash Withdrawals",
    field: "cashWithdrawals",
    type: "number",
    tooltip: "Total cash withdrawn by customers.",
  },
  {
    label: "Loan Disbursements (Program Loans)",
    field: "loanDisbursementsProgram",
    type: "number",
    tooltip: "Disbursements for program-based loans.",
  },
  {
    label: "Loan Disbursements (Business Loans)",
    field: "loanDisbursementsBusiness",
    type: "number",
    tooltip: "Disbursements for business loans.",
  },
  {
    label: "Loan Disbursements (Written-Off Loans)",
    field: "loanDisbursementsWrittenOff",
    type: "number",
    tooltip: "Disbursements related to written-off loans.",
  },
  {
    label: "Expense Payments",
    field: "expensePayments",
    type: "number",
    tooltip: "Payments for operational expenses.",
  },
  {
    label: "Other Disbursements",
    field: "otherDisbursements",
    type: "number",
    tooltip: "Any other cash outflows.",
  },
];

const cashDepositFields = [
  {
    label: "Deposit Slip No.",
    field: "depositSlipNo",
    type: "text",
    tooltip: "Unique number from the deposit slip (optional).",
  },
  {
    label: "Bank Name",
    field: "bankName",
    type: "text",
    tooltip: "Name of the bank where deposit was made (optional).",
  },
  {
    label: "Account No.",
    field: "accountNo",
    type: "text",
    tooltip: "Bank account number for the deposit (optional).",
  },
  {
    label: "Amount Deposited",
    field: "amountDeposited",
    type: "number",
    tooltip: "Total amount deposited to the bank (optional).",
  },
  {
    label: "Deposited By",
    field: "depositedBy",
    type: "text",
    tooltip: "Name of the person who made the deposit (optional).",
  },
];

// Initial form data with cashDeposit initialized as an empty object for safety
const initialFormData = {
  date: new Date().toISOString().split("T")[0], // Default to current date
  branchName: null,
  cashHoldingLimit: null,
  branchGrade: "N/A",
  beginningCash: {
    previousDayClosing: 0,
    cashInSafe: 0,
    totalAvailableCash: 0,
  },
  cashCollections: {
    customerDeposits: 0,
    loanRepaymentsProgram: 0,
    loanRepaymentsBusiness: 0,
    loanRepaymentsWrittenOff: 0,
    serviceFees: 0,
    otherCollections: 0,
    totalCashCollected: 0,
  },
  cashDisbursements: {
    cashWithdrawals: 0,
    loanDisbursementsProgram: 0,
    loanDisbursementsBusiness: 0,
    loanDisbursementsWrittenOff: 0,
    expensePayments: 0,
    otherDisbursements: 0,
    totalCashDisbursed: 0,
  },
  endOfDay: {
    totalAvailableCash: 0,
    totalCashCollected: 0,
    totalCashDisbursed: 0,
    expectedCashBalance: 0,
    actualCashCounted: 0,
    variance: 0,
    varianceExplanation: "",
  },
  cashDeposit: {},
  depositSlip: null,
};

// Custom theme for consistent styling
const theme = createTheme({
  palette: {
    primary: { main: "#1a237e", dark: "#0d1348" },
    secondary: { main: "#f57c00" },
    background: { paper: "#ffffff", default: "#f9fafb" },
    error: { main: "#d32f2f" },
    text: { primary: "#1a237e", secondary: "#546e7a" },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h4: { fontWeight: 700, color: "#1a237e" },
    h6: { fontWeight: 600, color: "#1a237e" },
    body1: { color: "#333", fontSize: "0.95rem" },
    caption: { color: "#546e7a", fontSize: "0.75rem" },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: "none",
          padding: "8px 16px",
          transition: "all 0.2s ease",
          "&:hover": { boxShadow: "0 2px 4px rgba(0,0,0,0.1)" },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
          transition: "box-shadow 0.3s ease",
          "&:hover": { boxShadow: "0 6px 16px rgba(0,0,0,0.1)" },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            borderRadius: 8,
            "& fieldset": { borderColor: "#e0e0e0" },
            "&:hover fieldset": { borderColor: "#1a237e" },
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
  },
  spacing: 8,
  shape: { borderRadius: 4 },
});

// Styled section component for reusable card layout
const StyledSection = styled(Card)(({ theme }) => ({
  marginBottom: theme.spacing(3),
  borderRadius: theme.shape.borderRadius * 3,
  backgroundColor: theme.palette.background.paper,
  overflow: "visible",
}));

// Reusable Section component
const Section = ({ title, description, children }) => (
  <StyledSection elevation={3}>
    <CardContent sx={{ padding: 3 }}>
      <Typography variant="h6" sx={{ mb: 1, fontWeight: "bold" }}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {description}
        </Typography>
      )}
      <Divider sx={{ mb: 2, borderColor: "#e0e0e0" }} />
      <Grid container spacing={2}>
        {children}
      </Grid>
    </CardContent>
  </StyledSection>
);

// Helper function to format currency safely
const formatCurrency = (value, locale = "en-ET", currency = "ETB") => {
  if (value == null || isNaN(value)) {
    return "N/A";
  }
  return value.toLocaleString(locale, { style: "currency", currency });
};

// Main component
const BranchCashReportForm = () => {
  const { user, loading: authLoading, hasPermission } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});
  const [openDialog, setOpenDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  // Permission check on mount
  useEffect(() => {
    if (!authLoading && user) {
      if (!hasPermission("submit_branch_cash_reports")) {
        enqueueSnackbar("You lack permission to submit cash reports.", {
          variant: "error",
        });
        navigate("/dashboard");
      }
    }
  }, [authLoading, user, hasPermission, navigate, enqueueSnackbar]);

  // Debounced form validation
  const validateForm = useCallback(
    debounce(() => {
      const newErrors = {};

      // Validate date (optional, but with constraints if provided)
      if (formData.date) {
        const today = new Date().toISOString().split("T")[0];
        const minDate = new Date();
        minDate.setDate(minDate.getDate() - 30);
        if (formData.date > today) {
          newErrors.date = "Date cannot be in the future.";
        } else if (formData.date < minDate.toISOString().split("T")[0]) {
          newErrors.date = "Date cannot be more than 30 days in the past.";
        }
      }

      // Validate branchName (optional)
      if (formData.branchName && !/^[A-Za-z\s]+$/.test(formData.branchName)) {
        newErrors.branchName =
          "Branch name must contain only letters and spaces.";
      } else if (formData.branchName && formData.branchName.length > 100) {
        newErrors.branchName = "Branch name must not exceed 100 characters.";
      }

      // Validate cashHoldingLimit (optional)
      if (
        formData.cashHoldingLimit != null &&
        (isNaN(formData.cashHoldingLimit) || formData.cashHoldingLimit < 0)
      ) {
        newErrors.cashHoldingLimit =
          "Cash holding limit must be a non-negative number.";
      }

      // Validate branchGrade (optional)
      if (
        formData.branchGrade &&
        !["A", "B", "C", "N/A"].includes(formData.branchGrade)
      ) {
        newErrors.branchGrade = "Branch grade must be A, B, C, or N/A.";
      }

      // Validate variance explanation if variance is non-zero
      if (
        Math.abs(formData.endOfDay.variance) > 0.01 &&
        !formData.endOfDay.varianceExplanation.trim()
      ) {
        newErrors["endOfDay.varianceExplanation"] =
          "Variance explanation is required when variance is not zero.";
      }

      // Validate required numeric fields in sections
      const requiredSections = {
        beginningCash: formData.beginningCash,
        cashCollections: formData.cashCollections,
        cashDisbursements: formData.cashDisbursements,
        endOfDay: formData.endOfDay,
      };

      Object.entries(requiredSections).forEach(([section, data]) => {
        Object.keys(data).forEach((field) => {
          if (field === "varianceExplanation") return;
          const value = data[field];
          if (value == null || isNaN(value) || value < 0) {
            newErrors[`${section}.${field}`] = `${field
              .replace(/([A-Z])/g, " $1")
              .trim()} must be a non-negative number.`;
          }
        });
      });

      // Validate cashDeposit fields (optional)
      if (formData.cashDeposit) {
        if (
          formData.cashDeposit.amountDeposited != null &&
          (isNaN(formData.cashDeposit.amountDeposited) ||
            formData.cashDeposit.amountDeposited < 0)
        ) {
          newErrors["cashDeposit.amountDeposited"] =
            "Amount deposited must be a non-negative number.";
        }
        cashDepositFields.forEach(({ field, type }) => {
          if (
            type === "text" &&
            formData.cashDeposit[field] != null &&
            formData.cashDeposit[field].length > 100
          ) {
            newErrors[`cashDeposit.${field}`] = `${field
              .replace(/([A-Z])/g, " $1")
              .trim()} must not exceed 100 characters.`;
          }
        });
      }

      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    }, 300),
    [formData]
  );

  // Handle form changes with calculations
  const handleChange = (e, section, field) => {
    const { value, files } = e.target;
    const type =
      cashCollectionFields.find((f) => f.field === field)?.type ||
      cashDisbursementFields.find((f) => f.field === field)?.type ||
      cashDepositFields.find((f) => f.field === field)?.type ||
      (field === "branchName" || field === "branchGrade" ? "text" : "number");
    let newValue = files
      ? files[0]
      : type === "number" && value !== ""
      ? Number(value)
      : type === "text"
      ? value.trim()
      : value;

    // Handle empty string for optional fields by setting to null
    if (
      (section === "general" &&
        ["date", "branchName", "cashHoldingLimit"].includes(field) &&
        value === "") ||
      (section === "cashDeposit" && type === "text" && value === "")
    ) {
      newValue = null;
    }

    setFormData((prev) => {
      const updated = { ...prev };
      let expectedCashBalance =
        updated.beginningCash.totalAvailableCash +
        updated.cashCollections.totalCashCollected -
        updated.cashDisbursements.totalCashDisbursed;

      if (section === "beginningCash") {
        updated.beginningCash = {
          ...prev.beginningCash,
          [field]: newValue,
          totalAvailableCash:
            (field === "cashInSafe"
              ? newValue ?? 0
              : prev.beginningCash.cashInSafe ?? 0) +
            (field === "previousDayClosing"
              ? newValue ?? 0
              : prev.beginningCash.previousDayClosing ?? 0),
        };
        expectedCashBalance =
          updated.beginningCash.totalAvailableCash +
          prev.cashCollections.totalCashCollected -
          prev.cashDisbursements.totalCashDisbursed;
      } else if (section === "cashCollections") {
        const newTotal = cashCollectionFields.reduce(
          (sum, f) =>
            sum +
            (f.field === field
              ? newValue ?? 0
              : prev.cashCollections[f.field] ?? 0),
          0
        );
        updated.cashCollections = {
          ...prev.cashCollections,
          [field]: newValue,
          totalCashCollected: newTotal,
        };
        expectedCashBalance =
          prev.beginningCash.totalAvailableCash +
          newTotal -
          prev.cashDisbursements.totalCashDisbursed;
      } else if (section === "cashDisbursements") {
        const newTotal = cashDisbursementFields.reduce(
          (sum, f) =>
            sum +
            (f.field === field
              ? newValue ?? 0
              : prev.cashDisbursements[f.field] ?? 0),
          0
        );
        updated.cashDisbursements = {
          ...prev.cashDisbursements,
          [field]: newValue,
          totalCashDisbursed: newTotal,
        };
        expectedCashBalance =
          prev.beginningCash.totalAvailableCash +
          prev.cashCollections.totalCashCollected -
          newTotal;
      } else if (section === "endOfDay") {
        updated.endOfDay = {
          ...prev.endOfDay,
          [field]:
            field === "varianceExplanation" ? String(newValue) : newValue,
          totalAvailableCash: prev.beginningCash.totalAvailableCash,
          totalCashCollected: prev.cashCollections.totalCashCollected,
          totalCashDisbursed: prev.cashDisbursements.totalCashDisbursed,
          expectedCashBalance,
          variance:
            field === "actualCashCounted" || field === "varianceExplanation"
              ? (field === "actualCashCounted"
                  ? newValue ?? 0
                  : prev.endOfDay.actualCashCounted ?? 0) - expectedCashBalance
              : prev.endOfDay.variance,
        };
      } else if (section === "cashDeposit") {
        updated.cashDeposit = {
          ...(prev.cashDeposit ?? {}),
          [field]: newValue,
        };
      } else if (section === "general") {
        updated[field] = newValue;
        if (field === "depositSlip") {
          updated.depositSlip = newValue;
        }
      }

      // Final endOfDay update with consistent calculations
      updated.endOfDay = {
        ...updated.endOfDay,
        totalAvailableCash: updated.beginningCash.totalAvailableCash,
        totalCashCollected: updated.cashCollections.totalCashCollected,
        totalCashDisbursed: updated.cashDisbursements.totalCashDisbursed,
        expectedCashBalance:
          updated.beginningCash.totalAvailableCash +
          updated.cashCollections.totalCashCollected -
          updated.cashDisbursements.totalCashDisbursed,
        variance:
          (updated.endOfDay.actualCashCounted ?? 0) -
          (updated.beginningCash.totalAvailableCash +
            updated.cashCollections.totalCashCollected -
            updated.cashDisbursements.totalCashDisbursed),
        varianceExplanation:
          Math.abs(updated.endOfDay.variance) < 0.01
            ? ""
            : String(updated.endOfDay.varianceExplanation ?? ""),
      };

      return updated;
    });

    // Clear error for the changed field
    setErrors((prev) => ({
      ...prev,
      [section === "general" ? field : `${section}.${field}`]: "",
    }));
  };

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) {
      enqueueSnackbar("Please correct the errors before submitting.", {
        variant: "error",
      });
      return;
    }
    setOpenDialog(true);
  };

  // Confirm and submit the form
  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      const payload = new FormData();
      const formattedData = {
        ...formData,
        createdBy: user.userId,
        branchGrade: formData.branchGrade || "N/A",
        endOfDay: {
          ...formData.endOfDay,
          varianceExplanation: String(
            Math.abs(formData.endOfDay.variance) < 0.01
              ? ""
              : formData.endOfDay.varianceExplanation ?? ""
          ),
        },
      };
      logger.debug("Submitting payload", { formattedData });
      payload.append("data", JSON.stringify(formattedData));
      if (formData.depositSlip) {
        payload.append("depositSlip", formData.depositSlip);
      }

      const response = await api.post("/branch-cash-reports", payload, {
        timeout: 15000,
      });
      logger.info("BranchCashReportForm.jsx: Report submitted successfully", {
        reportId: response.data?.data?.reportId,
        branchName: formData.branchName ?? "Not specified",
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Report submitted successfully!", { variant: "success" });
      setFormData(initialFormData);
      setErrors({});
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      navigate("/reports/my-reports");
    } catch (error) {
      const backendErrors = error.response?.data?.errors || [];
      const newErrors = {};
      backendErrors.forEach((err) => {
        newErrors[err.path || err.param] = err.msg;
      });
      setErrors(newErrors);
      const errorMessage =
        error.code === "ECONNABORTED"
          ? "Request timed out. Please check your network or try again later."
          : error.response?.data?.message || error.message;
      enqueueSnackbar(`Failed to submit report: ${errorMessage}`, {
        variant: "error",
      });
      logger.error("BranchCashReportForm.jsx: Failed to submit report", {
        error: error.message,
        status: error.response?.status,
        data: error.response?.data,
        formData,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsSubmitting(false);
      setOpenDialog(false);
    }
  };

  // Reset form to initial state
  const handleReset = () => {
    setFormData(initialFormData);
    setErrors({});
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    enqueueSnackbar("Form has been reset.", { variant: "info" });
  };

  // Close confirmation dialog
  const handleDialogClose = () => {
    setOpenDialog(false);
  };

  // Validate form on data changes
  useEffect(() => {
    validateForm();
  }, [formData, validateForm]);

  // Loading state
  if (authLoading || !user) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <CircularProgress />
        <Typography sx={{ ml: 2 }}>Loading...</Typography>
      </Box>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <Box
        sx={{
          maxWidth: 1200,
          mx: "auto",
          p: { xs: 2, sm: 3, md: 4 },
          bgcolor: "background.default",
          borderRadius: 2,
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          marginLeft: { sm: "256px" },
          width: { sm: "calc(100% - 256px)" },
          minHeight: "calc(100vh - 64px)",
        }}
        role="form"
        aria-label="Branch Cash Report Form"
      >
        <Typography
          variant="h4"
          sx={{
            mb: 4,
            textAlign: "center",
            fontWeight: "bold",
            color: "primary.main",
          }}
        >
          Omo Bank Daily Branch Cash Report
        </Typography>
        {Object.keys(errors).length > 0 && (
          <Alert
            severity="error"
            sx={{ mb: 3, borderRadius: 2, bgcolor: "#ffebee" }}
            aria-label="Form errors"
          >
            <Typography variant="body1" fontWeight={500}>
              Please address the following issues:
            </Typography>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {Object.entries(errors).map(
                ([key, message]) =>
                  message && (
                    <li key={key}>
                      <Typography variant="body2">{message}</Typography>
                    </li>
                  )
              )}
            </ul>
          </Alert>
        )}
        <form onSubmit={handleSubmit} noValidate>
          <Section
            title="General Information"
            description="Optionally provide the date, branch name, cash holding limit, and branch grade for the report."
          >
            <Grid item xs={12} sm={6}>
              <Tooltip title="Select the date for this report (optional, within the last 30 days).">
                <TextField
                  label="Report Date (Optional)"
                  type="date"
                  value={formData.date ?? ""}
                  onChange={(e) => handleChange(e, "general", "date")}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  inputProps={{
                    max: new Date().toISOString().split("T")[0],
                    min: new Date(new Date().setDate(new Date().getDate() - 30))
                      .toISOString()
                      .split("T")[0],
                    "aria-describedby": errors.date ? "date-error" : undefined,
                    "aria-invalid": !!errors.date,
                  }}
                  error={!!errors.date}
                  helperText={errors.date}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Tooltip title="Enter the branch name (optional). Use letters and spaces only.">
                <TextField
                  label="Branch Name (Optional)"
                  value={formData.branchName ?? ""}
                  onChange={(e) => handleChange(e, "general", "branchName")}
                  fullWidth
                  error={!!errors.branchName}
                  helperText={errors.branchName}
                  inputProps={{
                    maxLength: 100,
                    pattern: "[A-Za-z\\s]+",
                    "aria-describedby": errors.branchName
                      ? "branchName-error"
                      : undefined,
                    "aria-invalid": !!errors.branchName,
                  }}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Tooltip title="Enter the cash holding limit for the branch (optional).">
                <TextField
                  label="Cash Holding Limit (Optional)"
                  type="number"
                  step="0.01"
                  value={
                    formData.cashHoldingLimit != null
                      ? formData.cashHoldingLimit
                      : ""
                  }
                  onChange={(e) =>
                    handleChange(e, "general", "cashHoldingLimit")
                  }
                  fullWidth
                  error={!!errors.cashHoldingLimit}
                  helperText={errors.cashHoldingLimit}
                  inputProps={{
                    min: 0,
                    step: 0.01,
                    "aria-describedby": errors.cashHoldingLimit
                      ? "cashHoldingLimit-error"
                      : undefined,
                    "aria-invalid": !!errors.cashHoldingLimit,
                  }}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth error={!!errors.branchGrade}>
                <InputLabel id="branch-grade-label">
                  Branch Grade (Optional)
                </InputLabel>
                <Select
                  labelId="branch-grade-label"
                  id="branchGrade"
                  value={formData.branchGrade ?? ""}
                  label="Branch Grade (Optional)"
                  onChange={(e) => handleChange(e, "general", "branchGrade")}
                  inputProps={{
                    "aria-describedby": errors.branchGrade
                      ? "branchGrade-error"
                      : undefined,
                    "aria-invalid": !!errors.branchGrade,
                  }}
                  sx={{ bgcolor: "white" }}
                >
                  <MenuItem value="">None</MenuItem>
                  <MenuItem value="N/A">N/A</MenuItem>
                  <MenuItem value="A">A</MenuItem>
                  <MenuItem value="B">B</MenuItem>
                  <MenuItem value="C">C</MenuItem>
                </Select>
                {errors.branchGrade && (
                  <Typography color="error" variant="caption" sx={{ mt: 1 }}>
                    {errors.branchGrade}
                  </Typography>
                )}
              </FormControl>
            </Grid>
          </Section>
          <Section
            title="Beginning Cash Position"
            description="Enter the cash available at the start of the day."
          >
            <Grid item xs={12} sm={4}>
              <Tooltip title="Enter the previous day's closing cash balance.">
                <TextField
                  label="Previous Day’s Closing Cash"
                  type="number"
                  step="0.01"
                  value={formData.beginningCash.previousDayClosing ?? 0}
                  onChange={(e) =>
                    handleChange(e, "beginningCash", "previousDayClosing")
                  }
                  fullWidth
                  required
                  error={!!errors["beginningCash.previousDayClosing"]}
                  helperText={errors["beginningCash.previousDayClosing"]}
                  inputProps={{
                    min: 0,
                    step: 0.01,
                    "aria-required": "true",
                    "aria-describedby": errors[
                      "beginningCash.previousDayClosing"
                    ]
                      ? "previousDayClosing-error"
                      : undefined,
                    "aria-invalid":
                      !!errors["beginningCash.previousDayClosing"],
                  }}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Tooltip title="Enter the cash available in the safe at opening.">
                <TextField
                  label="Cash in Safe (Opening Balance)"
                  type="number"
                  step="0.01"
                  value={formData.beginningCash.cashInSafe ?? 0}
                  onChange={(e) =>
                    handleChange(e, "beginningCash", "cashInSafe")
                  }
                  fullWidth
                  required
                  error={!!errors["beginningCash.cashInSafe"]}
                  helperText={errors["beginningCash.cashInSafe"]}
                  inputProps={{
                    min: 0,
                    step: 0.01,
                    "aria-required": "true",
                    "aria-describedby": errors["beginningCash.cashInSafe"]
                      ? "cashInSafe-error"
                      : undefined,
                    "aria-invalid": !!errors["beginningCash.cashInSafe"],
                  }}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Total Available Cash at Opening"
                type="text"
                value={formatCurrency(
                  formData.beginningCash.totalAvailableCash
                )}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
          </Section>
          <Section
            title="Cash Collections"
            description="Record all cash inflows for the day."
          >
            {cashCollectionFields.map(({ label, field, type, tooltip }) => (
              <Grid item xs={12} sm={6} md={4} key={field}>
                <Tooltip title={tooltip}>
                  <TextField
                    label={label}
                    type={type}
                    step={type === "number" ? "0.01" : undefined}
                    value={formData.cashCollections[field] ?? 0}
                    onChange={(e) => handleChange(e, "cashCollections", field)}
                    fullWidth
                    required
                    error={!!errors[`cashCollections.${field}`]}
                    helperText={errors[`cashCollections.${field}`]}
                    inputProps={{
                      min: type === "number" ? 0 : undefined,
                      step: type === "number" ? 0.01 : undefined,
                      "aria-required": "true",
                      "aria-describedby": errors[`cashCollections.${field}`]
                        ? `${field}-error`
                        : undefined,
                      "aria-invalid": !!errors[`cashCollections.${field}`],
                    }}
                    sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                  />
                </Tooltip>
              </Grid>
            ))}
            <Grid item xs={12}>
              <TextField
                label="Total Cash Collected"
                type="text"
                value={formatCurrency(
                  formData.cashCollections.totalCashCollected
                )}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
          </Section>
          <Section
            title="Cash Disbursements"
            description="Record all cash outflows for the day."
          >
            {cashDisbursementFields.map(({ label, field, type, tooltip }) => (
              <Grid item xs={12} sm={6} md={4} key={field}>
                <Tooltip title={tooltip}>
                  <TextField
                    label={label}
                    type={type}
                    step={type === "number" ? "0.01" : undefined}
                    value={formData.cashDisbursements[field] ?? 0}
                    onChange={(e) =>
                      handleChange(e, "cashDisbursements", field)
                    }
                    fullWidth
                    required
                    error={!!errors[`cashDisbursements.${field}`]}
                    helperText={errors[`cashDisbursements.${field}`]}
                    inputProps={{
                      min: type === "number" ? 0 : undefined,
                      step: type === "number" ? 0.01 : undefined,
                      "aria-required": "true",
                      "aria-describedby": errors[`cashDisbursements.${field}`]
                        ? `${field}-error`
                        : undefined,
                      "aria-invalid": !!errors[`cashDisbursements.${field}`],
                    }}
                    sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                  />
                </Tooltip>
              </Grid>
            ))}
            <Grid item xs={12}>
              <TextField
                label="Total Cash Disbursed"
                type="text"
                value={formatCurrency(
                  formData.cashDisbursements.totalCashDisbursed
                )}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
          </Section>
          <Section
            title="End of Day Cash Position"
            description="Summarize the cash position at the end of the day."
          >
            <Grid item xs={12} sm={4}>
              <TextField
                label="Total Available Cash"
                type="text"
                value={formatCurrency(formData.endOfDay.totalAvailableCash)}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Total Cash Collected"
                type="text"
                value={formatCurrency(formData.endOfDay.totalCashCollected)}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Total Cash Disbursed"
                type="text"
                value={formatCurrency(formData.endOfDay.totalCashDisbursed)}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Expected Cash Balance"
                type="text"
                value={formatCurrency(formData.endOfDay.expectedCashBalance)}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Tooltip title="Enter the actual cash counted at the end of the day.">
                <TextField
                  label="Actual Cash Counted"
                  type="number"
                  step="0.01"
                  value={formData.endOfDay.actualCashCounted ?? 0}
                  onChange={(e) =>
                    handleChange(e, "endOfDay", "actualCashCounted")
                  }
                  fullWidth
                  required
                  error={!!errors["endOfDay.actualCashCounted"]}
                  helperText={errors["endOfDay.actualCashCounted"]}
                  inputProps={{
                    min: 0,
                    step: 0.01,
                    "aria-required": "true",
                    "aria-describedby": errors["endOfDay.actualCashCounted"]
                      ? "actualCashCounted-error"
                      : undefined,
                    "aria-invalid": !!errors["endOfDay.actualCashCounted"],
                  }}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Variance"
                type="text"
                value={formatCurrency(formData.endOfDay.variance)}
                disabled
                fullWidth
                sx={{ "& .MuiInputBase-root": { bgcolor: "#f5f5f5" } }}
              />
            </Grid>
            <Grid item xs={12}>
              <Tooltip title="Explain any variance between expected and actual cash. Required if variance is not zero.">
                <TextField
                  label="Variance Explanation"
                  value={formData.endOfDay.varianceExplanation ?? ""}
                  onChange={(e) =>
                    handleChange(e, "endOfDay", "varianceExplanation")
                  }
                  fullWidth
                  multiline
                  rows={4}
                  disabled={Math.abs(formData.endOfDay.variance) < 0.01}
                  inputProps={{
                    maxLength: 500,
                    "aria-describedby": errors["endOfDay.varianceExplanation"]
                      ? "varianceExplanation-error"
                      : undefined,
                    "aria-invalid": !!errors["endOfDay.varianceExplanation"],
                  }}
                  error={!!errors["endOfDay.varianceExplanation"]}
                  helperText={errors["endOfDay.varianceExplanation"]}
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
          </Section>
          <Section
            title="Cash Deposit to Central Account"
            description="Optionally record details of the cash deposited to the central account."
          >
            {cashDepositFields.map(({ label, field, type, tooltip }) => (
              <Grid item xs={12} sm={6} md={4} key={field}>
                <Tooltip title={tooltip}>
                  <TextField
                    label={label}
                    type={type}
                    step={type === "number" ? "0.01" : undefined}
                    value={
                      formData.cashDeposit?.[field] != null
                        ? formData.cashDeposit[field]
                        : ""
                    }
                    onChange={(e) => handleChange(e, "cashDeposit", field)}
                    fullWidth
                    error={!!errors[`cashDeposit.${field}`]}
                    helperText={errors[`cashDeposit.${field}`]}
                    inputProps={{
                      min: type === "number" ? 0 : undefined,
                      step: type === "number" ? 0.01 : undefined,
                      maxLength: type === "text" ? 100 : undefined,
                      "aria-describedby": errors[`cashDeposit.${field}`]
                        ? `${field}-error`
                        : undefined,
                      "aria-invalid": !!errors[`cashDeposit.${field}`],
                    }}
                    sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                  />
                </Tooltip>
              </Grid>
            ))}
            <Grid item xs={12}>
              <Tooltip title="Upload the deposit slip document, if available (optional).">
                <TextField
                  label="Deposit Slip (Optional)"
                  type="file"
                  onChange={(e) => handleChange(e, "general", "depositSlip")}
                  fullWidth
                  inputRef={fileInputRef}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{
                    accept: ".pdf,.jpg,.jpeg,.png",
                    "aria-describedby": "depositSlip-info",
                  }}
                  helperText="Optional: Upload a PDF, JPG, or PNG file."
                  sx={{ "& .MuiInputBase-root": { bgcolor: "white" } }}
                />
              </Tooltip>
            </Grid>
          </Section>
          <StyledSection elevation={3}>
            <CardContent sx={{ padding: 3 }}>
              <Typography variant="h6" sx={{ mb: 1, fontWeight: "bold" }}>
                Summary Preview
              </Typography>
              <Divider sx={{ mb: 2, borderColor: "#e0e0e0" }} />
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Branch:</strong>{" "}
                    {formData.branchName ?? "Not specified"}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Cash Holding Limit:</strong>{" "}
                    {formData.cashHoldingLimit != null
                      ? formatCurrency(formData.cashHoldingLimit)
                      : "Not specified"}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Branch Grade:</strong>{" "}
                    {formData.branchGrade ?? "Not specified"}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Total Collected:</strong>{" "}
                    {formatCurrency(
                      formData.cashCollections.totalCashCollected
                    )}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Total Disbursed:</strong>{" "}
                    {formatCurrency(
                      formData.cashDisbursements.totalCashDisbursed
                    )}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Expected Balance:</strong>{" "}
                    {formatCurrency(formData.endOfDay.expectedCashBalance)}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Actual Balance:</strong>{" "}
                    {formatCurrency(formData.endOfDay.actualCashCounted)}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography
                    variant="body1"
                    color={
                      formData.endOfDay.variance !== 0
                        ? "error.main"
                        : "text.primary"
                    }
                  >
                    <strong>Variance:</strong>{" "}
                    {formatCurrency(formData.endOfDay.variance)}
                    {formData.endOfDay.variance !== 0 &&
                      ` (Explanation: ${
                        formData.endOfDay.varianceExplanation ?? "Pending"
                      })`}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <Typography variant="body1">
                    <strong>Deposited:</strong>{" "}
                    {formData.cashDeposit?.amountDeposited != null
                      ? formatCurrency(formData.cashDeposit.amountDeposited)
                      : "Not specified"}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </StyledSection>
          <Box
            sx={{
              display: "flex",
              justifyContent: "flex-end",
              mt: 4,
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <Button
              variant="outlined"
              color="secondary"
              onClick={handleReset}
              aria-label="Reset form"
            >
              Reset Form
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              disabled={isSubmitting}
              aria-label="Submit report"
              startIcon={isSubmitting ? <CircularProgress size={20} /> : null}
            >
              {isSubmitting ? "Submitting..." : "Submit Report"}
            </Button>
          </Box>
        </form>
      </Box>
      <Dialog
        open={openDialog}
        onClose={handleDialogClose}
        aria-labelledby="confirm-submit-dialog"
        aria-describedby="confirm-submit-description"
        sx={{ "& .MuiDialog-container": { bgcolor: "transparent" } }}
      >
        <DialogTitle id="confirm-submit-dialog">
          Confirm Report Submission
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-submit-description">
            Are you sure you want to submit the daily cash report for{" "}
            {formData.branchName ?? "no branch specified"} on{" "}
            {formData.date ?? "no date specified"}? Please review all entries
            before confirming.
          </DialogContentText>
          <Typography variant="body2" color="text.secondary">
            <strong>Cash Holding Limit:</strong>{" "}
            {formData.cashHoldingLimit != null
              ? formatCurrency(formData.cashHoldingLimit)
              : "Not specified"}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            <strong>Branch Grade:</strong>{" "}
            {formData.branchGrade ?? "Not specified"}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDialogClose} color="secondary">
            Cancel
          </Button>
          <Button
            onClick={handleConfirmSubmit}
            color="primary"
            variant="contained"
            disabled={isSubmitting}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </ThemeProvider>
  );
};

export default BranchCashReportForm;
