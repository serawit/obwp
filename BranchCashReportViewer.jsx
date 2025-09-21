import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import {
  Box,
  CircularProgress,
  Typography,
  Card,
  CardContent,
  Grid,
  Pagination,
  TextField,
  Button,
  AppBar,
  Toolbar,
  IconButton,
  Collapse,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  ToggleButtonGroup,
  ToggleButton,
  Tooltip,
  Skeleton,
  ThemeProvider,
  createTheme,
  StyledEngineProvider,
  FormControl,
  Alert,
  AlertTitle,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip as ChartTooltip,
  Legend,
} from "chart.js";
import { useTable, useSortBy } from "react-table";
import moment from "moment";
import RefreshIcon from "@mui/icons-material/Refresh";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import GetAppIcon from "@mui/icons-material/GetApp";
import jsPDF from "jspdf";
import "jspdf-autotable";
import * as XLSX from "xlsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useSnackbar } from "notistack";
import { useNavigate } from "react-router-dom";
import DOMPurify from "dompurify";
import PropTypes from "prop-types";
import { getBranchCashReports } from "../services/api.js";
import {
  connectSocket,
  disconnectSocket,
  subscribeToNewCashReport,
} from "../services/socket.js";
import { debounce } from "lodash";
import logger from "../utils/logger.js";

// Constants
const PAGE_LIMIT = 10;
const SAMPLE_REPORTS = [
  {
    _id: "sample1",
    date: moment().toISOString().split("T")[0],
    branchName: "Addis Ababa Main Branch",
    cashHoldingLimit: 1000000,
    branchGrade: "A",
    beginningCash: {
      previousDayClosing: 500000,
      cashInSafe: 200000,
      totalAvailableCash: 700000,
    },
    cashCollections: {
      customerDeposits: 300000,
      loanRepaymentsProgram: 100000,
      loanRepaymentsBusiness: 50000,
      loanRepaymentsWrittenOff: 0,
      serviceFees: 20000,
      otherCollections: 10000,
      totalCashCollected: 480000,
    },
    cashDisbursements: {
      cashWithdrawals: 200000,
      loanDisbursementsProgram: 150000,
      loanDisbursementsBusiness: 50000,
      loanDisbursementsWrittenOff: 0,
      expensePayments: 30000,
      otherDisbursements: 10000,
      totalCashDisbursed: 440000,
    },
    endOfDay: {
      expectedCashBalance: 740000,
      actualCashCounted: 735000,
      variance: -5000,
      varianceExplanation:
        "Minor counting discrepancy due to cash handling error.",
    },
    cashDeposit: {
      depositSlipNo: "DS123456",
      bankName: "Omo Bank",
      accountNo: "1000123456789",
      amountDeposited: 500000,
      depositedBy: "John Doe",
    },
    createdBy: { name: "John Doe", email: "john.doe@example.com" },
  },
  {
    _id: "sample2",
    date: moment().subtract(1, "day").toISOString(),
    branchName: "Hawassa Branch",
    cashHoldingLimit: 800000,
    branchGrade: "B",
    beginningCash: {
      previousDayClosing: 400000,
      cashInSafe: 150000,
      totalAvailableCash: 550000,
    },
    cashCollections: {
      customerDeposits: 200000,
      loanRepaymentsProgram: 80000,
      loanRepaymentsBusiness: 30000,
      loanRepaymentsWrittenOff: 0,
      serviceFees: 15000,
      otherCollections: 5000,
      totalCashCollected: 330000,
    },
    cashDisbursements: {
      cashWithdrawals: 150000,
      loanDisbursementsProgram: 100000,
      loanDisbursementsBusiness: 40000,
      loanDisbursementsWrittenOff: 0,
      expensePayments: 20000,
      otherDisbursements: 5000,
      totalCashDisbursed: 315000,
    },
    endOfDay: {
      expectedCashBalance: 565000,
      actualCashCounted: 565000,
      variance: 0,
      varianceExplanation: "No variance recorded.",
    },
    cashDeposit: null,
    createdBy: { name: "Jane Smith", email: "jane.smith@example.com" },
  },
];

// Theme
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
            "&.Mui-focused fieldset": { borderColor: "#1a237e" },
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          padding: "8px 16px",
          borderBottom: "1px solid #e0e0e0",
        },
      },
    },
  },
  spacing: 8,
  shape: { borderRadius: 4 },
});

// Styled components
const StyledTableContainer = styled(TableContainer)(({ theme }) => ({
  borderRadius: theme.shape.borderRadius * 3,
  boxShadow: "0 6px 12px rgba(0,0,0,0.08)",
  backgroundColor: theme.palette.background.paper,
  marginBottom: theme.spacing(3),
}));

const StyledTableCell = styled(TableCell)(({ theme }) => ({
  fontWeight: 500,
  color: theme.palette.text.primary,
  "&:hover": {
    backgroundColor: theme.palette.background.default,
  },
}));

const StyledCard = styled(Card)(({ theme }) => ({
  borderRadius: theme.shape.borderRadius * 3,
  boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
  backgroundColor: theme.palette.background.paper,
  padding: theme.spacing(2),
}));

// Error Boundary
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    logger.error("ErrorBoundary caught error", {
      error: error.message,
      errorInfo,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ p: 3, textAlign: "center" }}>
          <Typography color="error">
            Something went wrong: {this.state.error?.message}
          </Typography>
          <Button
            variant="contained"
            onClick={() => window.location.reload()}
            sx={{ mt: 2 }}
          >
            Reload Page
          </Button>
        </Box>
      );
    }
    return this.props.children;
  }
}

// Register Chart.js
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  ChartTooltip,
  Legend
);

/**
 * BranchCashReportViewer component displays cash reports with table/chart views.
 * @component
 */
const BranchCashReportViewer = () => {
  const { user, loading: authLoading, logout, hasPermission } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [isSampleData, setIsSampleData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    selectedDate: moment().format("YYYY-MM-DD"),
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedReport, setExpandedReport] = useState(null);
  const [viewMode, setViewMode] = useState("table");
  const [search, setSearch] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  // Authorization check
  useEffect(() => {
    if (authLoading || !user) return;
    if (!user._id) {
      logger.error("Authentication error: No user ID", {
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Authentication error. Please log in again.", {
        variant: "error",
      });
      logout();
      navigate("/login", { replace: true });
      return;
    }
    const allowedRoles = ["system_admin", "branch_auditor"];
    if (
      !allowedRoles.includes(user.role) ||
      !hasPermission("view_branch_cash_reports")
    ) {
      logger.warn("Unauthorized access", {
        role: user.role,
        permission: "view_branch_cash_reports",
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("You are not authorized to view branch cash reports.", {
        variant: "error",
      });
      navigate("/dashboard");
    }
  }, [authLoading, user, hasPermission, enqueueSnackbar, logout, navigate]);

  // Initialize WebSocket
  useEffect(() => {
    if (!user || authLoading) return;
    const token = localStorage.getItem("token");
    if (!token) {
      logger.warn("No token for socket connection", {
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Unable to connect to real-time updates.", {
        variant: "warning",
      });
      return;
    }

    const initializeSocket = async () => {
      try {
        const socket = await connectSocket(token, 3, 1000);
        setSocketConnected(true);
        enqueueSnackbar("Connected to real-time updates", {
          variant: "success",
        });
      } catch (err) {
        setSocketConnected(false);
        enqueueSnackbar("Failed to connect to real-time updates.", {
          variant: "warning",
        });
        logger.error("Socket connection failed", {
          error: err.message,
          timestamp: new Date().toISOString(),
        });
      }
    };

    initializeSocket();

    return () => {
      disconnectSocket();
      setSocketConnected(false);
      logger.debug("Socket cleanup", { timestamp: new Date().toISOString() });
    };
  }, [user, authLoading, enqueueSnackbar]);

  // Subscribe to new cash reports
  useEffect(() => {
    if (!socketConnected) return;

    if (typeof subscribeToNewCashReport !== "function") {
      logger.warn("subscribeToNewCashReport is not defined or not a function", {
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar(
        "Real-time subscription unavailable. Please check socket service.",
        {
          variant: "warning",
        }
      );
      return () => {};
    }

    const handleNewCashReport = (report) => {
      if (!report || !report._id) {
        logger.warn("Invalid report received via socket", {
          timestamp: new Date().toISOString(),
        });
        return;
      }
      // Normalize createdBy for consistency
      const normalizedReport = {
        ...report,
        createdBy: report.createdBy
          ? typeof report.createdBy === "string"
            ? { name: report.createdBy, email: "N/A" }
            : {
                name: report.createdBy.name || "N/A",
                email: report.createdBy.email || "N/A",
              }
          : { name: "N/A", email: "N/A" },
      };
      logger.debug("Received new cash report", {
        reportId: normalizedReport._id,
        branchName: normalizedReport.branchName,
        createdBy: normalizedReport.createdBy.name,
        timestamp: new Date().toISOString(),
      });
      const reportDate = normalizedReport.date
        ? moment(normalizedReport.date).format("YYYY-MM-DD")
        : null;
      const selectedDate = filters.selectedDate;

      if (
        (!reportDate || reportDate === selectedDate) &&
        (!search ||
          (normalizedReport.branchName || "")
            .toLowerCase()
            .includes(search.toLowerCase()))
      ) {
        setReports((prev) => {
          const updatedReports = [normalizedReport, ...prev].slice(
            0,
            PAGE_LIMIT
          );
          setTotalPages((prev) =>
            Math.ceil((prev * PAGE_LIMIT + 1) / PAGE_LIMIT)
          );
          enqueueSnackbar(
            `New cash report added for ${DOMPurify.sanitize(
              normalizedReport.branchName || "N/A"
            )}`,
            {
              variant: "info",
            }
          );
          return updatedReports;
        });
        setIsSampleData(false);
      }
    };

    let unsubscribe;
    try {
      unsubscribe = subscribeToNewCashReport(handleNewCashReport);
    } catch (err) {
      logger.error("Failed to subscribe to cash reports", {
        error: err.message,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Failed to subscribe to real-time updates.", {
        variant: "error",
      });
      return () => {};
    }

    return () => {
      if (typeof unsubscribe === "function") {
        try {
          unsubscribe();
          logger.debug("Unsubscribed from cash reports", {
            timestamp: new Date().toISOString(),
          });
        } catch (err) {
          logger.error("Failed to unsubscribe from cash reports", {
            error: err.message,
            timestamp: new Date().toISOString(),
          });
        }
      }
    };
  }, [socketConnected, filters.selectedDate, search, enqueueSnackbar]);

  // Fetch reports
  const fetchReports = useCallback(
    debounce(async () => {
      if (!filters.selectedDate) {
        setError("Please select a date to view reports.");
        setReports([]);
        setTotalPages(1);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setIsSampleData(false);

      try {
        const params = { date: filters.selectedDate, page, limit: PAGE_LIMIT };
        logger.debug("Fetching reports", {
          params,
          timestamp: new Date().toISOString(),
        });
        const response = await getBranchCashReports(params);
        const {
          data: reports = [],
          total = 0,
          totalPages: responseTotalPages = 1,
        } = response;

        if (!Array.isArray(reports) || reports.length === 0) {
          logger.info("No reports found, using sample data", {
            timestamp: new Date().toISOString(),
          });
          setError("No reports found for the selected date.");
          setReports(SAMPLE_REPORTS);
          setIsSampleData(true);
          setTotalPages(Math.ceil(SAMPLE_REPORTS.length / PAGE_LIMIT));
          return;
        }

        // Normalize createdBy in fetched reports
        const validReports = reports
          .filter((report) => {
            if (!report || !report._id) {
              logger.warn("Invalid report data", {
                report,
                timestamp: new Date().toISOString(),
              });
              return false;
            }
            return true;
          })
          .map((report) => ({
            ...report,
            createdBy: report.createdBy
              ? typeof report.createdBy === "string"
                ? { name: report.createdBy, email: "N/A" }
                : {
                    name: report.createdBy.name || "N/A",
                    email: report.createdBy.email || "N/A",
                  }
              : { name: "N/A", email: "N/A" },
          }));

        setReports(validReports);
        setTotalPages(responseTotalPages || Math.ceil(total / PAGE_LIMIT) || 1);
        logger.debug("Received reports", {
          reportCount: validReports.length,
          total,
          totalPages: responseTotalPages,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        logger.error("Failed to fetch reports", {
          error: error.message,
          status: error.response?.status,
          data: error.response?.data,
          timestamp: new Date().toISOString(),
        });
        const errorMessage =
          error.response?.status === 401
            ? "Unauthorized access. Please log in again."
            : error.response?.status === 404
            ? "No reports found for the selected date."
            : `Failed to load reports: ${
                error.response?.data?.message || error.message
              }`;
        setError(errorMessage);
        setReports(SAMPLE_REPORTS);
        setIsSampleData(true);
        setTotalPages(Math.ceil(SAMPLE_REPORTS.length / PAGE_LIMIT));
      } finally {
        setLoading(false);
      }
    }, 500),
    [filters.selectedDate, page]
  );

  // Trigger fetch
  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Handle unauthorized
  useEffect(() => {
    const handleUnauthorized = () => {
      logger.error("Received auth-unauthorized event", {
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Session expired. Please log in again.", {
        variant: "error",
      });
      logout();
      navigate("/login", { replace: true });
    };
    window.addEventListener("auth-unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("auth-unauthorized", handleUnauthorized);
  }, [enqueueSnackbar, logout, navigate]);

  // Chart data
  const getReportChartData = useCallback(
    (report) => ({
      labels: ["Beginning Cash", "Collections", "Disbursements", "Deposit"],
      datasets: [
        {
          label: "Cash Amounts",
          data: [
            report.beginningCash?.totalAvailableCash || 0,
            report.cashCollections?.totalCashCollected || 0,
            report.cashDisbursements?.totalCashDisbursed || 0,
            report.cashDeposit && report.cashDeposit.amountDeposited != null
              ? report.cashDeposit.amountDeposited
              : 0,
          ],
          backgroundColor: ["#4CAF50", "#2196F3", "#F44336", "#FF9800"],
          borderColor: ["#388E3C", "#1976D2", "#D32F2F", "#F57C00"],
          borderWidth: 1,
        },
      ],
    }),
    []
  );

  // Summary stats
  const summaryStats = useMemo(() => {
    const totalReports = reports.length;
    const totalVariance = reports.reduce(
      (sum, report) => sum + (report.endOfDay?.variance || 0),
      0
    );
    const averageVariance = totalReports > 0 ? totalVariance / totalReports : 0;
    const highVarianceCount = reports.filter(
      (report) => Math.abs(report.endOfDay?.variance || 0) > 1000
    ).length;
    return {
      totalReports,
      averageVariance: Number(averageVariance.toFixed(2)),
      highVarianceCount,
    };
  }, [reports]);

  // Excel export data
  const excelData = useMemo(() => {
    return reports.map((report) => {
      if (!report) {
        logger.warn("Null report in excelData", {
          timestamp: new Date().toISOString(),
        });
        return {};
      }
      return {
        Date: report.date ? moment(report.date).format("YYYY-MM-DD") : "N/A",
        Branch: DOMPurify.sanitize(report.branchName || "N/A"),
        "Cash Holding Limit":
          report.cashHoldingLimit != null
            ? Number(report.cashHoldingLimit).toLocaleString("en-ET")
            : "N/A",
        "Branch Grade": report.branchGrade || "N/A",
        "Beginning Cash": report.beginningCash?.totalAvailableCash
          ? Number(report.beginningCash.totalAvailableCash).toLocaleString(
              "en-ET"
            )
          : "N/A",
        Collections: report.cashCollections?.totalCashCollected
          ? Number(report.cashCollections.totalCashCollected).toLocaleString(
              "en-ET"
            )
          : "N/A",
        Disbursements: report.cashDisbursements?.totalCashDisbursed
          ? Number(report.cashDisbursements.totalCashDisbursed).toLocaleString(
              "en-ET"
            )
          : "N/A",
        "End of Day Balance": report.endOfDay?.expectedCashBalance
          ? Number(report.endOfDay.expectedCashBalance).toLocaleString("en-ET")
          : "N/A",
        Variance: report.endOfDay?.variance
          ? Number(report.endOfDay.variance).toLocaleString("en-ET")
          : "N/A",
        "Variance Explanation": DOMPurify.sanitize(
          report.endOfDay?.varianceExplanation || "N/A"
        ),
        "Deposit Slip No": DOMPurify.sanitize(
          report.cashDeposit?.depositSlipNo || "N/A"
        ),
        "Bank Name": DOMPurify.sanitize(report.cashDeposit?.bankName || "N/A"),
        "Account No": DOMPurify.sanitize(
          report.cashDeposit?.accountNo || "N/A"
        ),
        "Amount Deposited":
          report.cashDeposit && report.cashDeposit.amountDeposited != null
            ? Number(report.cashDeposit.amountDeposited).toLocaleString("en-ET")
            : "N/A",
        "Deposited By": DOMPurify.sanitize(
          report.cashDeposit?.depositedBy || "N/A"
        ),
        "Created By": DOMPurify.sanitize(
          report.createdBy?.name || report.createdBy?.email || "N/A"
        ),
      };
    });
  }, [reports]);

  // Export to Excel
  const exportToExcel = useCallback(() => {
    if (
      excelData.length === 0 ||
      excelData.every((row) => Object.keys(row).length === 0)
    ) {
      enqueueSnackbar("No valid data available to export.", {
        variant: "warning",
      });
      return;
    }
    try {
      const ws = XLSX.utils.json_to_sheet(excelData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Branch Cash Reports");
      XLSX.writeFile(
        wb,
        `branch_cash_reports_${moment().format("YYYYMMDD_HHmmss")}${
          isSampleData ? "_sample" : ""
        }.xlsx`
      );
      logger.info("Exported to Excel", {
        reportCount: excelData.length,
        isSampleData,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar(
        `Exported to Excel successfully${
          isSampleData ? " (sample data)" : ""
        }.`,
        {
          variant: "success",
        }
      );
    } catch (error) {
      logger.error("Failed to export to Excel", {
        error: error.message,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Failed to export to Excel.", { variant: "error" });
    }
  }, [excelData, isSampleData, enqueueSnackbar]);

  // Export to PDF
  const exportToPDF = useCallback(() => {
    if (reports.length === 0) {
      enqueueSnackbar("No data available to export.", { variant: "warning" });
      return;
    }
    try {
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text(
        `Omo Bank Branch Cash Reports${isSampleData ? " (Sample Data)" : ""}`,
        14,
        20
      );
      doc.setFontSize(10);
      doc.autoTable({
        startY: 30,
        head: [
          [
            "Date",
            "Branch",
            "Collections",
            "Disbursements",
            "Variance",
            "Deposit",
            "Created By",
          ],
        ],
        body: reports.map((r) => [
          r.date ? moment(r.date).format("YYYY-MM-DD") : "N/A",
          DOMPurify.sanitize(r.branchName || "N/A"),
          `ETB ${Number(
            r.cashCollections?.totalCashCollected || 0
          ).toLocaleString("en-ET")}`,
          `ETB ${Number(
            r.cashDisbursements?.totalCashDisbursed || 0
          ).toLocaleString("en-ET")}`,
          `ETB ${Number(r.endOfDay?.variance || 0).toLocaleString("en-ET")}`,
          `ETB ${Number(r.cashDeposit?.amountDeposited || 0).toLocaleString(
            "en-ET"
          )}`,
          DOMPurify.sanitize(r.createdBy?.name || r.createdBy?.email || "N/A"),
        ]),
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [26, 35, 126], textColor: [255, 255, 255] },
        alternateRowStyles: { fillColor: [245, 245, 245] },
        columnStyles: {
          0: { cellWidth: 25 },
          1: { cellWidth: 30 },
          2: { cellWidth: 30 },
          3: { cellWidth: 30 },
          4: { cellWidth: 25 },
          5: { cellWidth: 25 },
          6: { cellWidth: 25 },
        },
      });
      doc.save(
        `branch_cash_reports_${moment().format("YYYYMMDD_HHmmss")}${
          isSampleData ? "_sample" : ""
        }.pdf`
      );
      logger.info("Exported to PDF", {
        reportCount: reports.length,
        isSampleData,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar(
        `Exported to PDF successfully${isSampleData ? " (sample data)" : ""}.`,
        {
          variant: "success",
        }
      );
    } catch (error) {
      logger.error("Failed to export to PDF", {
        error: error.message,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar("Failed to export to PDF.", { variant: "error" });
    }
  }, [reports, isSampleData, enqueueSnackbar]);

  // Chart options
  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top",
          labels: { font: { size: 12, family: "Roboto" } },
        },
        title: {
          display: true,
          text: `Cash Report Metrics${isSampleData ? " (Sample Data)" : ""}`,
          font: { size: 14, family: "Roboto" },
        },
        tooltip: {
          backgroundColor: theme.palette.primary.main,
          titleFont: { family: "Roboto" },
          bodyFont: { family: "Roboto" },
          callbacks: {
            label: (context) =>
              `ETB ${Number(context.raw || 0).toLocaleString("en-ET")}`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: "Amount (ETB)",
            font: { family: "Roboto" },
          },
          ticks: {
            callback: (value) => `ETB ${Number(value).toLocaleString("en-ET")}`,
          },
        },
        x: {
          title: {
            display: true,
            text: "Categories",
            font: { family: "Roboto" },
          },
        },
      },
    }),
    [isSampleData]
  );

  // Table columns
  const columns = useMemo(
    () => [
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) =>
          value ? moment(value).format("YYYY-MM-DD") : "N/A",
      },
      {
        Header: "Branch",
        accessor: "branchName",
        Cell: ({ value }) => DOMPurify.sanitize(value || "N/A"),
      },
      {
        Header: "Cash Holding Limit",
        accessor: "cashHoldingLimit",
        Cell: ({ value }) =>
          value != null
            ? `ETB ${Number(value).toLocaleString("en-ET")}`
            : "N/A",
      },
      {
        Header: "Branch Grade",
        accessor: "branchGrade",
        Cell: ({ value }) => value || "N/A",
      },
      {
        Header: "Collections",
        accessor: "cashCollections.totalCashCollected",
        Cell: ({ value }) =>
          `ETB ${Number(value || 0).toLocaleString("en-ET")}`,
      },
      {
        Header: "Disbursements",
        accessor: "cashDisbursements.totalCashDisbursed",
        Cell: ({ value }) =>
          `ETB ${Number(value || 0).toLocaleString("en-ET")}`,
      },
      {
        Header: "Variance",
        accessor: "endOfDay.variance",
        Cell: ({ value }) => (
          <Box
            sx={{
              color:
                Number(value || 0) !== 0
                  ? theme.palette.error.main
                  : theme.palette.text.primary,
              fontWeight: Number(value || 0) !== 0 ? 600 : 400,
            }}
          >
            {`ETB ${Number(value || 0).toLocaleString("en-ET")}`}
          </Box>
        ),
      },
      {
        Header: "Created By",
        accessor: "createdBy",
        Cell: ({ value }) =>
          DOMPurify.sanitize(value?.name || value?.email || "N/A"),
      },
      {
        Header: "Over Limit",
        accessor: "overLimit",
        Cell: ({ value, row }) => {
          const excess = Math.max(
            0,
            Number(row.original.endOfDay?.actualCashCounted || 0) -
              Number(row.original.cashHoldingLimit || 0)
          );
          if (excess > 0) {
            return (
              <Box sx={{ color: theme.palette.error.main, fontWeight: 600 }}>
                ETB {excess.toLocaleString("en-ET")}
              </Box>
            );
          }
          return (
            <Box sx={{ color: theme.palette.success.main }}>Within Limit</Box>
          );
        },
      },
      {
        Header: "Actions",
        Cell: ({ row }) => (
          <Button
            variant="text"
            color="primary"
            onClick={() => {
              if (!row.original._id) {
                logger.warn("Invalid report ID for navigation", {
                  report: row.original,
                  timestamp: new Date().toISOString(),
                });
                enqueueSnackbar("Invalid report ID.", { variant: "error" });
                return;
              }
              logger.debug("Navigating to report view", {
                reportId: row.original._id,
                timestamp: new Date().toISOString(),
              });
              navigate(`/reports/view/${row.original._id}`);
            }}
            aria-label={`View report ${row.original._id || "unknown"}`}
            disabled={isSampleData || !row.original._id}
            sx={{ textTransform: "none" }}
          >
            View
          </Button>
        ),
      },
    ],
    [navigate, isSampleData]
  );

  // Memoized filtered reports
  const filteredReports = useMemo(
    () =>
      search
        ? reports.filter((r) =>
            (r.branchName || "")
              .toLowerCase()
              .includes(DOMPurify.sanitize(search).toLowerCase())
          )
        : reports,
    [reports, search]
  );

  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } =
    useTable({ columns, data: filteredReports }, useSortBy);

  // Handlers
  const handleFilterChange = useCallback(
    (field) => (event) => {
      const value = event.target.value;
      if (field === "selectedDate") {
        if (!value) return;
        const today = moment().format("YYYY-MM-DD");
        const minDate = moment().subtract(30, "days").format("YYYY-MM-DD");
        if (value > today) {
          enqueueSnackbar("Date cannot be in the future.", {
            variant: "error",
          });
          return;
        }
        if (value < minDate) {
          enqueueSnackbar("Date cannot be more than 30 days in the past.", {
            variant: "error",
          });
          return;
        }
      }
      if (filters[field] === value) return;
      setFilters((prev) => ({ ...prev, [field]: value }));
      setPage(1);
      logger.debug(`Filter changed: ${field} = ${value}`, {
        timestamp: new Date().toISOString(),
      });
    },
    [filters, enqueueSnackbar]
  );

  const handleSearchChange = useCallback(
    (event) => {
      const value = DOMPurify.sanitize(event.target.value.slice(0, 100));
      if (search === value) return;
      setSearch(value);
      setPage(1);
      logger.debug(`Search changed: ${value}`, {
        timestamp: new Date().toISOString(),
      });
    },
    [search]
  );

  const handlePageChange = useCallback(
    (event, value) => {
      if (page === value) return;
      setPage(value);
      logger.debug(`Page changed: ${value}`, {
        timestamp: new Date().toISOString(),
      });
    },
    [page]
  );

  const handleViewModeChange = useCallback(
    (event, newView) => {
      if (newView && viewMode !== newView) {
        setViewMode(newView);
        logger.debug(`View mode changed: ${newView}`, {
          timestamp: new Date().toISOString(),
        });
      }
    },
    [viewMode]
  );

  const handleClearFilters = useCallback(() => {
    setFilters({ selectedDate: moment().format("YYYY-MM-DD") });
    setSearch("");
    setPage(1);
    logger.info("Filters cleared", { timestamp: new Date().toISOString() });
  }, []);

  const handleRetry = useCallback(() => {
    setError(null);
    fetchReports();
    logger.info("Retry fetch reports", { timestamp: new Date().toISOString() });
  }, [fetchReports]);

  const toggleReportDetails = useCallback((reportId) => {
    setExpandedReport((prev) => (prev === reportId ? null : reportId));
    logger.debug(`Toggled report details: ${reportId}`, {
      timestamp: new Date().toISOString(),
    });
  }, []);

  if (authLoading || !user) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          bgcolor: theme.palette.background.default,
        }}
      >
        <CircularProgress color="primary" />
        <Typography
          sx={{ ml: 2, fontWeight: 500, color: theme.palette.text.primary }}
        >
          Loading...
        </Typography>
      </Box>
    );
  }

  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <ErrorBoundary>
          <Box
            sx={{
              p: { xs: 2, sm: 3, md: 4 },
              bgcolor: theme.palette.background.default,
              minHeight: "100vh",
            }}
            role="main"
            aria-label="Branch Cash Reports Viewer"
          >
            <AppBar
              position="sticky"
              sx={{
                bgcolor: theme.palette.background.paper,
                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
              }}
            >
              <Toolbar>
                <Typography
                  variant="h4"
                  sx={{
                    flexGrow: 1,
                    fontWeight: 700,
                    color: theme.palette.primary.main,
                  }}
                >
                  Omo Bank Branch Cash Reports
                </Typography>
                <Tooltip title="Export to Excel">
                  <span>
                    <Button
                      variant="outlined"
                      startIcon={<GetAppIcon />}
                      onClick={exportToExcel}
                      disabled={reports.length === 0 || loading}
                      sx={{
                        mr: 1,
                        borderRadius: theme.shape.borderRadius,
                        color: theme.palette.primary.main,
                        borderColor: theme.palette.primary.main,
                      }}
                      aria-label="Export reports to Excel"
                    >
                      Excel
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip title="Export to PDF">
                  <span>
                    <Button
                      variant="outlined"
                      startIcon={<GetAppIcon />}
                      onClick={exportToPDF}
                      disabled={reports.length === 0 || loading}
                      sx={{
                        mr: 1,
                        borderRadius: theme.shape.borderRadius,
                        color: theme.palette.primary.main,
                        borderColor: theme.palette.primary.main,
                      }}
                      aria-label="Export reports to PDF"
                    >
                      PDF
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip title="Refresh Reports">
                  <span>
                    <IconButton
                      onClick={fetchReports}
                      disabled={loading}
                      color="primary"
                      aria-label="Refresh reports"
                    >
                      <RefreshIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              </Toolbar>
            </AppBar>

            <Box sx={{ mt: 4, maxWidth: 1200, mx: "auto" }}>
              <StyledCard
                sx={{ mb: 3, p: 3 }}
                role="region"
                aria-label="Filter controls"
              >
                <Typography
                  variant="h6"
                  sx={{
                    mb: 2,
                    fontWeight: 600,
                    color: theme.palette.text.primary,
                  }}
                >
                  Filters
                </Typography>
                <Divider sx={{ mb: 2, borderColor: "#e0e0e0" }} />
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6} md={3}>
                    <FormControl fullWidth>
                      <Tooltip title="Select the report date (within last 30 days)">
                        <TextField
                          label="Select Date"
                          type="date"
                          value={filters.selectedDate || ""}
                          onChange={handleFilterChange("selectedDate")}
                          InputLabelProps={{ shrink: true }}
                          inputProps={{
                            max: moment().format("YYYY-MM-DD"),
                            min: moment()
                              .subtract(30, "days")
                              .format("YYYY-MM-DD"),
                            "aria-describedby": "date-filter",
                          }}
                          disabled={loading}
                          sx={{
                            "& .MuiInputBase-root": {
                              bgcolor: theme.palette.background.paper,
                            },
                          }}
                        />
                      </Tooltip>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <FormControl fullWidth>
                      <Tooltip title="Search reports by branch name">
                        <TextField
                          label="Search by Branch"
                          value={search}
                          onChange={handleSearchChange}
                          disabled={loading}
                          inputProps={{
                            maxLength: 100,
                            "aria-describedby": "search-filter",
                          }}
                          sx={{
                            "& .MuiInputBase-root": {
                              bgcolor: theme.palette.background.paper,
                            },
                          }}
                        />
                      </Tooltip>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="outlined"
                      color="secondary"
                      onClick={handleClearFilters}
                      disabled={loading}
                      sx={{
                        borderRadius: theme.shape.borderRadius,
                        textTransform: "none",
                      }}
                      aria-label="Clear filters"
                    >
                      Clear Filters
                    </Button>
                  </Grid>
                </Grid>
              </StyledCard>

              <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} md={4}>
                  <StyledCard sx={{ p: 2 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        mb: 2,
                        fontWeight: 600,
                        color: theme.palette.text.primary,
                      }}
                    >
                      Summary Statistics
                      {isSampleData && (
                        <Typography
                          component="span"
                          sx={{
                            ml: 1,
                            color: theme.palette.secondary.main,
                            fontSize: "0.9rem",
                          }}
                        >
                          (Sample Data)
                        </Typography>
                      )}
                    </Typography>
                    <Divider sx={{ mb: 2, borderColor: "#e0e0e0" }} />
                    {loading ? (
                      <>
                        <Skeleton variant="text" width="60%" sx={{ mb: 1 }} />
                        <Skeleton variant="text" width="60%" sx={{ mb: 1 }} />
                        <Skeleton variant="text" width="60%" />
                      </>
                    ) : (
                      <>
                        <Typography variant="body1" sx={{ mb: 1 }}>
                          Total Reports: {summaryStats.totalReports}
                        </Typography>
                        <Typography variant="body1" sx={{ mb: 1 }}>
                          Average Variance: ETB{" "}
                          {summaryStats.averageVariance.toLocaleString("en-ET")}
                        </Typography>
                        <Typography variant="body1">
                          High Variance Reports:{" "}
                          {summaryStats.highVarianceCount}
                        </Typography>
                        <Typography variant="body1" sx={{ mt: 1 }}>
                          Real-Time Updates:{" "}
                          {socketConnected ? "Connected" : "Disconnected"}
                        </Typography>
                      </>
                    )}
                  </StyledCard>
                </Grid>
              </Grid>

              <StyledCard sx={{ p: 3 }}>
                <ToggleButtonGroup
                  value={viewMode}
                  exclusive
                  onChange={handleViewModeChange}
                  aria-label="View mode toggle"
                  size="small"
                  sx={{ mb: 2 }}
                >
                  <ToggleButton
                    value="chart"
                    aria-label="Chart view"
                    sx={{ borderRadius: theme.shape.borderRadius }}
                  >
                    Chart View
                  </ToggleButton>
                  <ToggleButton
                    value="table"
                    aria-label="Table view"
                    sx={{ borderRadius: theme.shape.borderRadius }}
                  >
                    Table View
                  </ToggleButton>
                </ToggleButtonGroup>

                {loading && (
                  <Box sx={{ p: 3, textAlign: "center" }}>
                    <CircularProgress color="primary" />
                    <Typography
                      sx={{ mt: 2, color: theme.palette.text.primary }}
                    >
                      Loading reports...
                    </Typography>
                  </Box>
                )}

                {error && (
                  <Box
                    sx={{
                      p: 3,
                      bgcolor: "#ffebee",
                      borderRadius: theme.shape.borderRadius,
                      mb: 3,
                    }}
                  >
                    <Typography color="error" sx={{ mb: 2 }}>
                      {error}
                      {isSampleData && (
                        <Typography
                          component="span"
                          sx={{ ml: 1, color: theme.palette.secondary.main }}
                        >
                          Displaying sample data below.
                        </Typography>
                      )}
                    </Typography>
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={handleRetry}
                      disabled={loading}
                      sx={{
                        borderRadius: theme.shape.borderRadius,
                        textTransform: "none",
                      }}
                      aria-label="Retry loading reports"
                    >
                      Retry
                    </Button>
                  </Box>
                )}

                {!loading && !error && filteredReports.length === 0 && (
                  <Typography
                    variant="body1"
                    sx={{
                      textAlign: "center",
                      mt: 4,
                      color: theme.palette.text.primary,
                    }}
                  >
                    No reports found for the selected criteria.
                  </Typography>
                )}

                {!loading &&
                  filteredReports.length > 0 &&
                  viewMode === "chart" && (
                    <>
                      {isSampleData && (
                        <Box
                          sx={{
                            p: 2,
                            bgcolor: "#fef3c7",
                            borderRadius: theme.shape.borderRadius,
                            mb: 3,
                          }}
                        >
                          <Typography
                            sx={{
                              color: theme.palette.secondary.dark,
                              fontWeight: 500,
                            }}
                          >
                            Note: Displaying sample data due to no records
                            found.
                          </Typography>
                        </Box>
                      )}
                      <Grid container spacing={3}>
                        {filteredReports.map((report) => (
                          <Grid item xs={12} md={6} key={report._id}>
                            <StyledCard>
                              <CardContent>
                                <Typography
                                  variant="h6"
                                  sx={{
                                    fontWeight: 600,
                                    color: theme.palette.text.primary,
                                  }}
                                >
                                  {DOMPurify.sanitize(
                                    report.branchName || "N/A"
                                  )}
                                </Typography>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    color: theme.palette.text.secondary,
                                    mb: 2,
                                  }}
                                >
                                  Date:{" "}
                                  {report.date
                                    ? moment(report.date).format("YYYY-MM-DD")
                                    : "N/A"}
                                </Typography>
                                {loading ? (
                                  <Skeleton
                                    variant="rectangular"
                                    height={200}
                                  />
                                ) : (
                                  <Box sx={{ height: 200, mb: 2 }}>
                                    <Bar
                                      data={getReportChartData(report)}
                                      options={chartOptions}
                                    />
                                  </Box>
                                )}
                                <Divider
                                  sx={{ my: 2, borderColor: "#e0e0e0" }}
                                />
                                <Button
                                  endIcon={
                                    expandedReport === report._id ? (
                                      <ExpandLessIcon />
                                    ) : (
                                      <ExpandMoreIcon />
                                    )
                                  }
                                  onClick={() =>
                                    toggleReportDetails(report._id)
                                  }
                                  size="small"
                                  sx={{
                                    textTransform: "none",
                                    color: theme.palette.primary.main,
                                  }}
                                  aria-label={
                                    expandedReport === report._id
                                      ? "Hide details"
                                      : "Show details"
                                  }
                                >
                                  {expandedReport === report._id
                                    ? "Hide Details"
                                    : "Show Details"}
                                </Button>
                                <Collapse in={expandedReport === report._id}>
                                  <Box sx={{ mt: 2 }}>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>Cash Holding Limit:</strong>{" "}
                                      {report.cashHoldingLimit != null
                                        ? `ETB ${Number(
                                            report.cashHoldingLimit
                                          ).toLocaleString("en-ET")}`
                                        : "N/A"}
                                    </Typography>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>Branch Grade:</strong>{" "}
                                      {report.branchGrade || "N/A"}
                                    </Typography>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>Beginning Cash:</strong>
                                      <ul>
                                        <li>
                                          Previous Day Closing: ETB{" "}
                                          {Number(
                                            report.beginningCash
                                              ?.previousDayClosing || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Cash in Safe: ETB{" "}
                                          {Number(
                                            report.beginningCash?.cashInSafe ||
                                              0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Total Available: ETB{" "}
                                          {Number(
                                            report.beginningCash
                                              ?.totalAvailableCash || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                      </ul>
                                    </Typography>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>Cash Collections:</strong>
                                      <ul>
                                        <li>
                                          Customer Deposits: ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.customerDeposits || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Loan Repayments (Program): ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.loanRepaymentsProgram || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Loan Repayments (Business): ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.loanRepaymentsBusiness || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Loan Repayments (Written Off): ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.loanRepaymentsWrittenOff || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Service Fees: ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.serviceFees || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Other Collections: ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.otherCollections || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Total Collected: ETB{" "}
                                          {Number(
                                            report.cashCollections
                                              ?.totalCashCollected || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                      </ul>
                                    </Typography>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>Cash Disbursements:</strong>
                                      <ul>
                                        <li>
                                          Cash Withdrawals: ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.cashWithdrawals || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Loan Disbursements (Program): ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.loanDisbursementsProgram || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Loan Disbursements (Business): ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.loanDisbursementsBusiness || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Loan Disbursements (Written Off): ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.loanDisbursementsWrittenOff || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Expense Payments: ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.expensePayments || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Other Disbursements: ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.otherDisbursements || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Total Disbursed: ETB{" "}
                                          {Number(
                                            report.cashDisbursements
                                              ?.totalCashDisbursed || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                      </ul>
                                    </Typography>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>End of Day:</strong>
                                      <ul>
                                        <li>
                                          Expected Balance: ETB{" "}
                                          {Number(
                                            report.endOfDay
                                              ?.expectedCashBalance || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Actual Cash: ETB{" "}
                                          {Number(
                                            report.endOfDay
                                              ?.actualCashCounted || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Variance: ETB{" "}
                                          {Number(
                                            report.endOfDay?.variance || 0
                                          ).toLocaleString("en-ET")}
                                        </li>
                                        <li>
                                          Variance Explanation:{" "}
                                          {DOMPurify.sanitize(
                                            report.endOfDay
                                              ?.varianceExplanation || "N/A"
                                          )}
                                        </li>
                                      </ul>
                                    </Typography>
                                    <Typography variant="body2" sx={{ mb: 1 }}>
                                      <strong>Cash Deposit:</strong>
                                      <ul>
                                        <li>
                                          Deposit Slip No:{" "}
                                          {DOMPurify.sanitize(
                                            report.cashDeposit?.depositSlipNo ||
                                              "N/A"
                                          )}
                                        </li>
                                        <li>
                                          Bank Name:{" "}
                                          {DOMPurify.sanitize(
                                            report.cashDeposit?.bankName ||
                                              "N/A"
                                          )}
                                        </li>
                                        <li>
                                          Account No:{" "}
                                          {DOMPurify.sanitize(
                                            report.cashDeposit?.accountNo ||
                                              "N/A"
                                          )}
                                        </li>
                                        <li>
                                          Amount Deposited: ETB{" "}
                                          {report.cashDeposit &&
                                          report.cashDeposit.amountDeposited !=
                                            null
                                            ? Number(
                                                report.cashDeposit
                                                  .amountDeposited
                                              ).toLocaleString("en-ET")
                                            : "N/A"}
                                        </li>
                                        <li>
                                          Deposited By:{" "}
                                          {DOMPurify.sanitize(
                                            report.cashDeposit?.depositedBy ||
                                              "N/A"
                                          )}
                                        </li>
                                      </ul>
                                    </Typography>
                                    <Typography variant="body2">
                                      <strong>Created By:</strong>{" "}
                                      {DOMPurify.sanitize(
                                        report.createdBy?.name ||
                                          report.createdBy?.email ||
                                          "N/A"
                                      )}
                                    </Typography>
                                  </Box>
                                </Collapse>
                              </CardContent>
                            </StyledCard>
                          </Grid>
                        ))}
                      </Grid>
                    </>
                  )}

                {!loading &&
                  filteredReports.length > 0 &&
                  viewMode === "table" && (
                    <>
                      {isSampleData && (
                        <Box
                          sx={{
                            p: 2,
                            bgcolor: "#fef3c7",
                            borderRadius: theme.shape.borderRadius,
                            mb: 3,
                          }}
                        >
                          <Typography
                            sx={{
                              color: theme.palette.secondary.dark,
                              fontWeight: 500,
                            }}
                          >
                            Note: Displaying sample data due to no records
                            found.
                          </Typography>
                        </Box>
                      )}
                      <StyledTableContainer component={Paper}>
                        <Table
                          {...getTableProps()}
                          sx={{ minWidth: 650 }}
                          aria-label="Branch cash reports table"
                        >
                          <TableHead>
                            {headerGroups.map((headerGroup) => {
                              const { key, ...headerGroupProps } =
                                headerGroup.getHeaderGroupProps();
                              return (
                                <TableRow key={key} {...headerGroupProps}>
                                  {headerGroup.headers.map((column) => {
                                    const { key: columnKey, ...columnProps } =
                                      column.getHeaderProps(
                                        column.getSortByToggleProps()
                                      );
                                    return (
                                      <StyledTableCell
                                        key={columnKey}
                                        {...columnProps}
                                        sx={{
                                          py: 1.5,
                                          bgcolor:
                                            theme.palette.background.default,
                                        }}
                                      >
                                        {column.render("Header")}
                                        <span>
                                          {column.isSorted
                                            ? column.isSortedDesc
                                              ? " ↓"
                                              : " ↑"
                                            : ""}
                                        </span>
                                      </StyledTableCell>
                                    );
                                  })}
                                </TableRow>
                              );
                            })}
                          </TableHead>
                          <TableBody {...getTableBodyProps()}>
                            {loading
                              ? Array.from({ length: 5 }).map((_, index) => (
                                  <TableRow key={`skeleton-${index}`}>
                                    {columns.map((_, colIndex) => (
                                      <StyledTableCell key={colIndex}>
                                        <Skeleton variant="text" />
                                      </StyledTableCell>
                                    ))}
                                  </TableRow>
                                ))
                              : rows.map((row) => {
                                  prepareRow(row);
                                  const { key, ...rowProps } =
                                    row.getRowProps();
                                  return (
                                    <TableRow
                                      key={key}
                                      {...rowProps}
                                      sx={{
                                        "&:hover": {
                                          bgcolor:
                                            theme.palette.background.default,
                                        },
                                        bgcolor:
                                          Math.abs(
                                            row.original.endOfDay?.variance || 0
                                          ) > 1000
                                            ? "#ffebee"
                                            : "inherit",
                                      }}
                                    >
                                      {row.cells.map((cell) => {
                                        const { key: cellKey, ...cellProps } =
                                          cell.getCellProps();
                                        return (
                                          <StyledTableCell
                                            key={cellKey}
                                            {...cellProps}
                                            sx={{ py: 1 }}
                                          >
                                            {cell.render("Cell")}
                                          </StyledTableCell>
                                        );
                                      })}
                                    </TableRow>
                                  );
                                })}
                          </TableBody>
                        </Table>
                      </StyledTableContainer>
                    </>
                  )}

                {totalPages > 1 && (
                  <Box
                    sx={{ mt: 4, display: "flex", justifyContent: "center" }}
                  >
                    <Pagination
                      count={totalPages}
                      page={page}
                      onChange={handlePageChange}
                      color="primary"
                      size="large"
                      aria-label="Pagination for reports"
                      disabled={loading}
                    />
                  </Box>
                )}
              </StyledCard>

              <Box sx={{ textAlign: "center", mt: 4 }}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => navigate("/reports/submit")}
                  aria-label="Submit New Report"
                  sx={{
                    minWidth: 200,
                    borderRadius: theme.shape.borderRadius,
                    textTransform: "none",
                  }}
                  disabled={isSampleData}
                >
                  Submit New Report
                </Button>
              </Box>
            </Box>
          </Box>
        </ErrorBoundary>
      </ThemeProvider>
    </StyledEngineProvider>
  );
};

BranchCashReportViewer.propTypes = {};

export default memo(BranchCashReportViewer);
