import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Grid,
  IconButton,
  Tooltip,
  ToggleButtonGroup,
  ToggleButton,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import { Download, Refresh } from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip as ChartTooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import api, { API_ENDPOINTS } from "../services/api";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import { useAuth } from "../context/AuthContext";
import useApi from "../services/useApi";
import logger from "../utils/logger";
import { debounce } from "lodash";
import { ThemeProvider, createTheme, styled } from "@mui/material/styles";
import moment from "moment";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  ChartTooltip,
  Legend
);

// Sample data for fallback
const SAMPLE_REPORTS = [
  {
    id: "sample1",
    date: moment().format("YYYY-MM-DD"),
    branchName: "Addis Ababa Main Branch",
    branchGrade: "A",
    cashHoldingLimit: 1000000,
    totalCashCollected: 480000,
    totalCashDisbursed: 440000,
    variance: -5000,
    varianceExplanation: "Minor discrepancy due to cash handling",
    amountDeposited: 475000,
    depositSlipNo: "DS12345",
    bankName: "Omo Bank",
    accountNo: "1234567890",
    depositSlipFile: "sample_deposit_slip.pdf",
    uploadReport: "sample_report.pdf",
    createdBy: "Sample User",
    createdAt: moment().format("YYYY-MM-DD HH:mm:ss"),
  },
  {
    id: "sample2",
    date: moment().subtract(1, "days").format("YYYY-MM-DD"),
    branchName: "Bahir Dar Branch",
    branchGrade: "B",
    cashHoldingLimit: 800000,
    totalCashCollected: 350000,
    totalCashDisbursed: 340000,
    variance: 1000,
    varianceExplanation: "Overage due to unrecorded deposit",
    amountDeposited: 345000,
    depositSlipNo: "DS67890",
    bankName: "Omo Bank",
    accountNo: "0987654321",
    depositSlipFile: "sample_deposit_slip2.pdf",
    uploadReport: "sample_report2.pdf",
    createdBy: "Sample User",
    createdAt: moment().subtract(1, "days").format("YYYY-MM-DD HH:mm:ss"),
  },
];

// Theme consistent with Dashboard.jsx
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
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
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

const StyledPaper = styled(Paper)(({ theme }) => ({
  borderRadius: theme.shape.borderRadius * 3,
  boxShadow: "0 6px 12px rgba(0,0,0,0.08)",
  backgroundColor: theme.palette.background.paper,
}));

// Validate MongoDB ObjectID
const isValidObjectId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

const BranchCashReportList = () => {
  const {
    user,
    loading: authLoading,
    socket,
    isConnected,
    refreshAuth,
  } = useAuth();
  const { execute, isLoading } = useApi();
  const [reports, setReports] = useState([]);
  const [total, setTotal] = useState(0);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 10,
  });
  const [filters, setFilters] = useState({
    date: moment().format("YYYY-MM-DD"),
    branch: "",
    grade: "",
  });
  const [branches, setBranches] = useState([]);
  const [socketError, setSocketError] = useState(null);
  const [noReportsMessage, setNoReportsMessage] = useState(null);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState("table");
  const [isSampleData, setIsSampleData] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isDev = process.env.NODE_ENV === "development";
  const isInitialQueryProcessed = useRef(false);

  // Parse query parameters for pre-filtering
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const date = params.get("date");
    if (date && !filters.date && !isInitialQueryProcessed.current) {
      const today = moment().format("YYYY-MM-DD");
      const minDate = moment().subtract(30, "days").format("YYYY-MM-DD");
      if (date <= today && date >= minDate) {
        setFilters((prev) => ({ ...prev, date }));
        logger.info("[BranchCashReportList] Pre-filtering by query param", {
          date,
          timestamp: new Date().toISOString(),
        });
      }
      isInitialQueryProcessed.current = true;
    }
  }, [location.search, filters.date]);

  // Fetch branches
  const fetchBranches = useCallback(async () => {
    try {
      let endpoint = "/orgUnits?type=branch";
      let fetchedBranches = [];

      if (user?.role === "SYSTEM_ADMIN") {
        const response = await execute(
          () => api.get(endpoint),
          "Fetched all branches for SYSTEM_ADMIN",
          "Failed to fetch branches for SYSTEM_ADMIN"
        );
        fetchedBranches = response.data?.data?.orgUnits || [];
      } else if (user?.structureUnit?._id) {
        const response = await execute(
          () => api.get(`${endpoint}&id=${user.structureUnit._id}`),
          "Fetched user branch",
          "Failed to fetch user branch"
        );
        fetchedBranches = response.data?.data?.orgUnits || [];
      } else {
        logger.warn(
          "[BranchCashReportList] No structureUnit assigned, using fallback",
          {
            userId: user?.userId,
            role: user?.role,
            timestamp: new Date().toISOString(),
          }
        );
        setError("No structure unit assigned. Using sample data for testing.");
        setIsSampleData(true);
        setBranches([
          {
            id: "sample1",
            name: "Addis Ababa Main Branch",
            grade: "A",
            cashHoldingLimit: 1000000,
          },
          {
            id: "sample2",
            name: "Bahir Dar Branch",
            grade: "B",
            cashHoldingLimit: 800000,
          },
        ]);
        return;
      }

      if (fetchedBranches.length === 0) {
        logger.warn("[BranchCashReportList] No branches found", {
          userId: user?.userId,
          endpoint,
          timestamp: new Date().toISOString(),
        });
        setError("No branches available. Using sample data for testing.");
        setIsSampleData(true);
        setBranches([
          {
            id: "sample1",
            name: "Addis Ababa Main Branch",
            grade: "A",
            cashHoldingLimit: 1000000,
          },
          {
            id: "sample2",
            name: "Bahir Dar Branch",
            grade: "B",
            cashHoldingLimit: 800000,
          },
        ]);
        return;
      }

      const sanitizedBranches = fetchedBranches.map((b) => ({
        id: b._id,
        name: b.name || "N/A",
        cashHoldingLimit: Number(b.cashHoldingLimit) || 0,
        grade: b.grade || "N/A",
      }));

      setBranches(sanitizedBranches);
      logger.info("[BranchCashReportList] Branches fetched", {
        userId: user?.userId,
        role: user?.role,
        branches: sanitizedBranches.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error("[BranchCashReportList] Failed to load branches", {
        message: error.response?.data?.message || error.message,
        status: error.response?.status,
        errors: error.response?.data?.errors,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      const errorMessage =
        error.response?.status === 404
          ? "No branches found. Using sample data."
          : error.response?.status === 401
          ? "Authentication failed. Attempting to refresh session..."
          : "Failed to load branches. Using sample data for testing.";
      setError(errorMessage);
      setIsSampleData(true);
      setBranches([
        {
          id: "sample1",
          name: "Addis Ababa Main Branch",
          grade: "A",
          cashHoldingLimit: 1000000,
        },
        {
          id: "sample2",
          name: "Bahir Dar Branch",
          grade: "B",
          cashHoldingLimit: 800000,
        },
      ]);
      if (error.response?.status === 401) {
        refreshAuth().catch(() => {
          navigate("/login", { replace: true });
        });
      }
    }
  }, [execute, user, navigate, refreshAuth]);

  // Fetch reports
  const fetchReports = useCallback(async () => {
    try {
      const queryParams = {
        date: filters.date || undefined,
        grade: filters.grade || undefined,
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
      };

      if (user?.role === "SYSTEM_ADMIN" && filters.branch) {
        queryParams.branchId = filters.branch;
      } else if (user?.structureUnit?._id) {
        queryParams.branchId = user.structureUnit._id;
      }

      if (isDev) {
        logger.info("[BranchCashReportList] Fetching reports", {
          queryParams,
          userId: user?.userId,
          role: user?.role,
          timestamp: new Date().toISOString(),
        });
      }

      let sanitizedReports = [];
      if (isSampleData) {
        sanitizedReports = SAMPLE_REPORTS;
        setTotal(sanitizedReports.length);
      } else {
        const response = await execute(
          () =>
            api.get(API_ENDPOINTS.BRANCH_CASH_REPORTS, { params: queryParams }),
          "Reports fetched successfully",
          "Failed to fetch reports",
          { maxRetries: 3, retryDelay: 1500 }
        );

        const fetchedReports = response.data?.data?.reports || [];
        sanitizedReports = fetchedReports
          .filter(
            (report) => report && typeof report === "object" && report._id
          )
          .map((report) => ({
            id: report._id,
            date: report.date || null,
            branchName: report.branchId?.name || report.branchName || "N/A",
            branchGrade: report.branchId?.grade || report.branchGrade || "N/A",
            cashHoldingLimit:
              Number(report.cashHoldingLimit || report.cashLimit) || 0,
            totalCashCollected:
              Number(report.cashCollections?.totalCashCollected) || 0,
            totalCashDisbursed:
              Number(report.cashDisbursements?.totalCashDisbursed) || 0,
            variance: Number(report.endOfDay?.variance) || 0,
            varianceExplanation: report.endOfDay?.varianceExplanation || "N/A",
            amountDeposited: Number(report.cashDeposit?.amountDeposited) || 0,
            depositSlipNo: report.cashDeposit?.depositSlipNo || "N/A",
            bankName: report.cashDeposit?.bankName || "N/A",
            accountNo: report.cashDeposit?.accountNo || "N/A",
            depositSlipFile: report.cashDeposit?.depositSlipFile || null,
            uploadReport: report.uploadReport || null,
            createdBy: report.createdBy?.name || report.createdBy || "Unknown",
            createdAt: report.createdAt
              ? moment(report.createdAt).format("YYYY-MM-DD HH:mm:ss")
              : "N/A",
          }));

        if (fetchedReports.length !== sanitizedReports.length) {
          logger.warn("[BranchCashReportList] Invalid reports filtered out", {
            originalCount: fetchedReports.length,
            sanitizedCount: sanitizedReports.length,
            timestamp: new Date().toISOString(),
          });
        }

        setTotal(
          response.data?.data?.pagination?.total || sanitizedReports.length
        );
      }

      setReports(sanitizedReports);
      setNoReportsMessage(
        sanitizedReports.length === 0
          ? isSampleData
            ? "Displaying sample data due to no records found."
            : "No reports found for the selected filters. Try adjusting the date, branch, or grade."
          : null
      );
      setError(null);
    } catch (error) {
      logger.error("[BranchCashReportList] Failed to fetch reports", {
        message: error.response?.data?.message || error.message,
        status: error.response?.status,
        errors: error.response?.data?.errors,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      const errorMsg =
        error.response?.status === 429
          ? "Too many requests. Please try again later."
          : error.response?.status === 401
          ? "Authentication failed. Attempting to refresh session..."
          : "Failed to fetch reports. Using sample data for testing.";
      setError(errorMsg);
      setIsSampleData(true);
      setReports(SAMPLE_REPORTS);
      setTotal(SAMPLE_REPORTS.length);
      setNoReportsMessage("Displaying sample data due to no records found.");
      if (error.response?.status === 401) {
        refreshAuth().catch(() => {
          navigate("/login", { replace: true });
        });
      }
    }
  }, [
    paginationModel,
    filters,
    user,
    execute,
    isDev,
    navigate,
    refreshAuth,
    isSampleData,
  ]);

  // Handle refresh
  const handleRefresh = useCallback(() => {
    setSocketError(null);
    setError(null);
    setIsSampleData(false);
    fetchReports();
    if (socket && !isConnected) {
      socket.connect();
      logger.info("[BranchCashReportList] Attempting socket reconnection", {
        timestamp: new Date().toISOString(),
      });
    }
  }, [fetchReports, socket, isConnected]);

  // Debounced filter change
  const debouncedHandleFilterChange = useMemo(
    () =>
      debounce((e) => {
        const { name, value } = e.target;
        if (name === "date" && value) {
          const today = moment().format("YYYY-MM-DD");
          const minDate = moment().subtract(30, "days").format("YYYY-MM-DD");
          if (value > today) {
            setError("Date cannot be in the future.");
            return;
          }
          if (value < minDate) {
            setError("Date cannot be more than 30 days in the past.");
            return;
          }
        }
        setFilters((prev) => ({ ...prev, [name]: value }));
        setPaginationModel((prev) => ({ ...prev, page: 0 }));
        logger.info("[BranchCashReportList] Filter changed", {
          filter: name,
          value,
          userId: user?.userId,
          timestamp: new Date().toISOString(),
        });
      }, 300),
    [user]
  );

  // Fetch branches and reports
  useEffect(() => {
    if (!authLoading && user) {
      fetchBranches();
      fetchReports();
    }
  }, [fetchBranches, fetchReports, authLoading, user]);

  // Socket.IO handling
  useEffect(() => {
    if (!authLoading && user) {
      if (!socket) {
        logger.warn("[BranchCashReportList] Socket instance not available", {
          timestamp: new Date().toISOString(),
        });
        setSocketError(
          "Real-time updates unavailable. Socket not initialized. Use the refresh button."
        );
        return;
      }

      if (!isConnected) {
        logger.warn("[BranchCashReportList] Socket not connected", {
          timestamp: new Date().toISOString(),
        });
        setSocketError(
          "Real-time updates unavailable. Use the refresh button to update reports."
        );
      }

      socket.on("connect", () => {
        logger.info("[BranchCashReportList] Socket connected", {
          timestamp: new Date().toISOString(),
        });
        setSocketError(null);
        socket.emit("join", "Approvals");
      });

      socket.on("newBranchCashReport", (data) => {
        logger.info(
          "[BranchCashReportList] Received newBranchCashReport event",
          {
            reportId: data._id,
            branchName: data.branchName,
            timestamp: new Date().toISOString(),
          }
        );
        const reportDate = data.date
          ? moment(data.date).format("YYYY-MM-DD")
          : null;
        if (!filters.date || reportDate === filters.date) {
          fetchReports();
        }
      });

      socket.on("connect_error", (err) => {
        logger.error("[BranchCashReportList] Socket.IO connection error", {
          message: err.message,
          timestamp: new Date().toISOString(),
        });
        setSocketError(
          `Real-time updates unavailable: ${err.message}. Click "Retry Socket" or use the refresh button.`
        );
      });

      socket.on("disconnect", () => {
        logger.warn("[BranchCashReportList] Socket disconnected", {
          timestamp: new Date().toISOString(),
        });
        setSocketError(
          "Real-time updates unavailable. Click 'Retry Socket' or use the refresh button."
        );
      });

      return () => {
        socket.off("connect");
        socket.off("newBranchCashReport");
        socket.off("connect_error");
        socket.off("disconnect");
      };
    }
  }, [authLoading, user, socket, isConnected, fetchReports, filters.date]);

  // Chart data
  const getReportChartData = useCallback(
    (report) => ({
      labels: ["Beginning Cash", "Collections", "Disbursements", "Deposit"],
      datasets: [
        {
          label: "Cash Amounts",
          data: [
            report.beginningCash?.totalAvailableCash || 0,
            report.totalCashCollected || 0,
            report.totalCashDisbursed || 0,
            report.amountDeposited || 0,
          ],
          backgroundColor: ["#4CAF50", "#2196F3", "#F44336", "#FF9800"],
          borderColor: ["#388E3C", "#1976D2", "#D32F2F", "#F57C00"],
          borderWidth: 1,
        },
      ],
    }),
    []
  );

  // Chart options
  const chartOptions = {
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
  };

  // Export to Excel
  const handleExportExcel = useCallback(() => {
    try {
      logger.info("[BranchCashReportList] Exporting reports to Excel", {
        reportCount: reports.length,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      const exportData = reports.map((report) => ({
        Date: report.date ? moment(report.date).format("YYYY-MM-DD") : "N/A",
        Branch: report.branchName,
        Grade: report.branchGrade,
        "Cash Holding Limit": report.cashHoldingLimit.toLocaleString("en-ET", {
          style: "currency",
          currency: "ETB",
        }),
        "Total Cash Collected": report.totalCashCollected.toLocaleString(
          "en-ET",
          { style: "currency", currency: "ETB" }
        ),
        "Total Cash Disbursed": report.totalCashDisbursed.toLocaleString(
          "en-ET",
          { style: "currency", currency: "ETB" }
        ),
        Variance: report.variance.toLocaleString("en-ET", {
          style: "currency",
          currency: "ETB",
        }),
        "Variance Explanation": report.varianceExplanation,
        "Amount Deposited": report.amountDeposited.toLocaleString("en-ET", {
          style: "currency",
          currency: "ETB",
        }),
        "Deposit Slip No": report.depositSlipNo,
        "Bank Name": report.bankName,
        "Account No": report.accountNo,
        "Created By": report.createdBy,
        "Created At": report.createdAt,
      }));
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Branch Cash Reports");
      XLSX.writeFile(
        workbook,
        `BranchCashReports_${moment().format("YYYYMMDD_HHmmss")}.xlsx`
      );
      logger.info("[BranchCashReportList] Excel export successful", {
        reportCount: exportData.length,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error("[BranchCashReportList] Failed to export Excel", {
        message: error.message,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      setError("Failed to export reports to Excel. Please try again.");
    }
  }, [reports, user]);

  // Export to PDF
  const handleExportPDF = useCallback(() => {
    try {
      logger.info("[BranchCashReportList] Exporting reports to PDF", {
        reportCount: reports.length,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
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
          r.branchName,
          `ETB ${Number(r.totalCashCollected || 0).toLocaleString("en-ET")}`,
          `ETB ${Number(r.totalCashDisbursed || 0).toLocaleString("en-ET")}`,
          `ETB ${Number(r.variance || 0).toLocaleString("en-ET")}`,
          `ETB ${Number(r.amountDeposited || 0).toLocaleString("en-ET")}`,
          r.createdBy,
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
      doc.save(`BranchCashReports_${moment().format("YYYYMMDD_HHmmss")}.pdf`);
      logger.info("[BranchCashReportList] PDF export successful", {
        reportCount: reports.length,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error("[BranchCashReportList] Failed to export PDF", {
        message: error.message,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      setError("Failed to export reports to PDF. Please try again.");
    }
  }, [reports, user, isSampleData]);

  // Download file
  const handleDownloadFile = useCallback(
    async (filename) => {
      if (!filename) {
        setError("No file available for download.");
        return;
      }
      try {
        logger.info("[BranchCashReportList] Downloading file", {
          filename,
          userId: user?.userId,
          timestamp: new Date().toISOString(),
        });
        if (isSampleData) {
          setError("Sample data files are not available for download.");
          return;
        }
        const response = await execute(
          () =>
            api.get(
              `${API_ENDPOINTS.BRANCH_CASH_REPORTS}/download/${filename}`,
              { responseType: "blob" }
            ),
          "File downloaded successfully",
          "Failed to download file",
          { maxRetries: 3, retryDelay: 1500 }
        );
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        logger.info("[BranchCashReportList] File download successful", {
          filename,
          userId: user?.userId,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        logger.error("[BranchCashReportList] Failed to download file", {
          message: error.message,
          status: error.response?.status,
          userId: user?.userId,
          timestamp: new Date().toISOString(),
        });
        setError(
          `Failed to download file: ${error.message}. Please try again.`
        );
        if (error.response?.status === 401) {
          refreshAuth().catch(() => {
            navigate("/login", { replace: true });
          });
        }
      }
    },
    [execute, user, navigate, refreshAuth, isSampleData]
  );

  // View details
  const handleViewDetails = useCallback(
    (reportId) => {
      if (!isValidObjectId(reportId)) {
        logger.error("[BranchCashReportList] Invalid report ID", {
          reportId,
          userId: user?.userId,
          timestamp: new Date().toISOString(),
        });
        setError("Invalid report ID. Please try again.");
        return;
      }
      logger.info("[BranchCashReportList] Navigating to report details", {
        reportId,
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
      navigate(`/reports/branch-cash/${reportId}`);
    },
    [navigate, user]
  );

  // Retry socket
  const handleRetrySocket = useCallback(() => {
    if (socket) {
      socket.connect();
      logger.info("[BranchCashReportList] Retrying socket connection", {
        userId: user?.userId,
        timestamp: new Date().toISOString(),
      });
    } else {
      logger.warn(
        "[BranchCashReportList] Cannot retry: Socket instance not available",
        {
          userId: user?.userId,
          timestamp: new Date().toISOString(),
        }
      );
      setSocketError("Socket not initialized. Please refresh the page.");
    }
  }, [socket, user]);

  // Summary statistics
  const summaryStats = useMemo(() => {
    return reports.reduce(
      (acc, report) => ({
        totalCollected: acc.totalCollected + (report.totalCashCollected || 0),
        totalDisbursed: acc.totalDisbursed + (report.totalCashDisbursed || 0),
        totalVariance: acc.totalVariance + (report.variance || 0),
        highVarianceCount:
          acc.highVarianceCount +
          (Math.abs(report.variance || 0) > 1000 ? 1 : 0),
      }),
      {
        totalCollected: 0,
        totalDisbursed: 0,
        totalVariance: 0,
        highVarianceCount: 0,
      }
    );
  }, [reports]);

  // Table columns
  const columns = useMemo(
    () => [
      {
        field: "date",
        headerName: "Date",
        width: 120,
        valueGetter: (params) =>
          params.row?.date
            ? moment(params.row.date).format("YYYY-MM-DD")
            : "N/A",
      },
      {
        field: "branchName",
        headerName: "Branch",
        width: 150,
      },
      {
        field: "branchGrade",
        headerName: "Grade",
        width: 100,
      },
      {
        field: "cashHoldingLimit",
        headerName: "Cash Holding Limit",
        width: 150,
        type: "number",
        valueFormatter: ({ value }) =>
          Number(value).toLocaleString("en-ET", {
            style: "currency",
            currency: "ETB",
          }),
      },
      {
        field: "totalCashCollected",
        headerName: "Total Collected",
        width: 120,
        type: "number",
        valueFormatter: ({ value }) =>
          Number(value).toLocaleString("en-ET", {
            style: "currency",
            currency: "ETB",
          }),
      },
      {
        field: "totalCashDisbursed",
        headerName: "Total Disbursed",
        width: 120,
        type: "number",
        valueFormatter: ({ value }) =>
          Number(value).toLocaleString("en-ET", {
            style: "currency",
            currency: "ETB",
          }),
      },
      {
        field: "variance",
        headerName: "Variance",
        width: 100,
        type: "number",
        valueFormatter: ({ value }) =>
          Number(value).toLocaleString("en-ET", {
            style: "currency",
            currency: "ETB",
          }),
        renderCell: (params) => (
          <Tooltip
            title={
              params.row.varianceExplanation !== "N/A"
                ? params.row.varianceExplanation
                : "No explanation provided"
            }
          >
            <span
              style={{
                color:
                  Math.abs(params.value) > 1000
                    ? theme.palette.error.main
                    : "inherit",
                fontWeight: Math.abs(params.value) > 1000 ? "bold" : "normal",
              }}
            >
              {Number(params.value).toLocaleString("en-ET", {
                style: "currency",
                currency: "ETB",
              })}
            </span>
          </Tooltip>
        ),
      },
      {
        field: "amountDeposited",
        headerName: "Amount Deposited",
        width: 120,
        type: "number",
        valueFormatter: ({ value }) =>
          Number(value).toLocaleString("en-ET", {
            style: "currency",
            currency: "ETB",
          }),
      },
      {
        field: "depositSlipNo",
        headerName: "Deposit Slip No",
        width: 120,
      },
      {
        field: "bankName",
        headerName: "Bank Name",
        width: 120,
      },
      {
        field: "accountNo",
        headerName: "Account No",
        width: 120,
      },
      {
        field: "depositSlipFile",
        headerName: "Deposit Slip",
        width: 100,
        renderCell: (params) => {
          if (!params.row?.depositSlipFile || isSampleData) return null;
          return (
            <Tooltip title="Download deposit slip">
              <Button
                variant="outlined"
                size="small"
                startIcon={<Download />}
                onClick={() => handleDownloadFile(params.row.depositSlipFile)}
                disabled={isLoading}
                aria-label={`Download deposit slip for report ${params.row.id}`}
                sx={{ textTransform: "none" }}
              >
                Download
              </Button>
            </Tooltip>
          );
        },
      },
      {
        field: "uploadReport",
        headerName: "Upload Report",
        width: 100,
        renderCell: (params) => {
          if (!params.row?.uploadReport || isSampleData) return null;
          return (
            <Tooltip title="Download upload report">
              <Button
                variant="outlined"
                size="small"
                startIcon={<Download />}
                onClick={() => handleDownloadFile(params.row.uploadReport)}
                disabled={isLoading}
                aria-label={`Download upload report for report ${params.row.id}`}
                sx={{ textTransform: "none" }}
              >
                Download
              </Button>
            </Tooltip>
          );
        },
      },
      {
        field: "actions",
        headerName: "Details",
        width: 120,
        renderCell: (params) => {
          if (!params.row?.id) return null;
          return (
            <Tooltip title="View report details">
              <Button
                variant="contained"
                size="small"
                onClick={() => handleViewDetails(params.row.id)}
                disabled={isLoading}
                aria-label={`View details for report ${params.row.id}`}
                sx={{
                  textTransform: "none",
                  bgcolor: theme.palette.primary.main,
                }}
              >
                View Details
              </Button>
            </Tooltip>
          );
        },
      },
    ],
    [handleDownloadFile, handleViewDetails, isLoading, isSampleData]
  );

  // Handle view mode change
  const handleViewModeChange = (event, newView) => {
    if (newView) {
      setViewMode(newView);
      logger.debug(`View mode changed: ${newView}`, {
        timestamp: new Date().toISOString(),
      });
    }
  };

  if (authLoading || !user) {
    return (
      <ThemeProvider theme={theme}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: "100vh",
            bgcolor: theme.palette.background.default,
          }}
          aria-label="Loading authentication"
        >
          <CircularProgress color="primary" />
          <Typography
            sx={{ ml: 2, fontWeight: 500, color: theme.palette.text.primary }}
          >
            Loading authentication...
          </Typography>
        </Box>
      </ThemeProvider>
    );
  }

  if (!user.userId) {
    return (
      <ThemeProvider theme={theme}>
        <Box
          sx={{
            maxWidth: 1200,
            mx: "auto",
            p: { xs: 2, md: 4 },
            bgcolor: theme.palette.background.paper,
            borderRadius: 2,
            boxShadow: 3,
          }}
        >
          <Alert severity="error" aria-label="Authentication error">
            Authentication error. Please log in again.
            <Button
              variant="contained"
              color="primary"
              onClick={() => navigate("/login")}
              sx={{ mt: 2 }}
              aria-label="Log in again"
            >
              Log In Again
            </Button>
          </Alert>
        </Box>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <Box
        sx={{
          maxWidth: 1200,
          mx: "auto",
          p: { xs: 2, md: 4 },
          bgcolor: theme.palette.background.default,
        }}
        role="main"
        aria-label="Branch Daily Cash Reports"
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 3,
          }}
        >
          <Typography
            variant="h4"
            sx={{ fontWeight: 700, color: theme.palette.primary.main }}
            aria-label="Page title"
          >
            Omo Bank Branch Cash Reports
          </Typography>
          <Box>
            <Tooltip title="Refresh report list">
              <IconButton
                onClick={handleRefresh}
                disabled={isLoading}
                aria-label="Refresh reports"
                sx={{ color: theme.palette.primary.main, mr: 1 }}
              >
                <Refresh />
              </IconButton>
            </Tooltip>
            {socketError && (
              <Tooltip title="Retry socket connection">
                <Button
                  variant="outlined"
                  onClick={handleRetrySocket}
                  disabled={isLoading || !socket}
                  aria-label="Retry socket connection"
                  sx={{
                    textTransform: "none",
                    borderColor: theme.palette.primary.main,
                  }}
                >
                  Retry Socket
                </Button>
              </Tooltip>
            )}
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} aria-label="Error message">
            {error}
            {error.includes("sample data") && (
              <Button
                variant="contained"
                onClick={handleRefresh}
                sx={{ ml: 2, textTransform: "none" }}
                aria-label="Retry loading reports"
              >
                Retry
              </Button>
            )}
          </Alert>
        )}
        {noReportsMessage && (
          <Alert severity="info" sx={{ mb: 2 }} aria-label="No reports message">
            {noReportsMessage}
          </Alert>
        )}
        {socketError && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            aria-label="Socket error message"
          >
            {socketError}
          </Alert>
        )}
        {isLoading && (
          <Box
            sx={{ display: "flex", justifyContent: "center", mb: 2 }}
            aria-label="Loading reports"
          >
            <CircularProgress size={24} color="primary" />
            <Typography sx={{ ml: 2, color: theme.palette.text.primary }}>
              Loading reports...
            </Typography>
          </Box>
        )}

        <StyledPaper sx={{ p: 2, mb: 3 }}>
          <Typography
            variant="h6"
            sx={{ mb: 2, fontWeight: 600, color: theme.palette.text.primary }}
          >
            Summary Statistics{isSampleData ? " (Sample Data)" : ""}
          </Typography>
          <Typography variant="body1" sx={{ mb: 1 }}>
            <strong>Total Cash Collected:</strong>{" "}
            {summaryStats.totalCollected.toLocaleString("en-ET", {
              style: "currency",
              currency: "ETB",
            })}
          </Typography>
          <Typography variant="body1" sx={{ mb: 1 }}>
            <strong>Total Cash Disbursed:</strong>{" "}
            {summaryStats.totalDisbursed.toLocaleString("en-ET", {
              style: "currency",
              currency: "ETB",
            })}
          </Typography>
          <Typography variant="body1" sx={{ mb: 1 }}>
            <strong>Total Variance:</strong>{" "}
            {summaryStats.totalVariance.toLocaleString("en-ET", {
              style: "currency",
              currency: "ETB",
            })}
          </Typography>
          <Typography variant="body1">
            <strong>High Variance Reports:</strong>{" "}
            {summaryStats.highVarianceCount}
          </Typography>
          <Typography variant="body1" sx={{ mt: 1 }}>
            <strong>Real-Time Updates:</strong>{" "}
            {isConnected ? "Connected" : "Disconnected"}
          </Typography>
        </StyledPaper>

        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={4}>
            <Tooltip title="Filter reports by date (optional, within last 30 days)">
              <TextField
                label="Filter by Date (Optional)"
                type="date"
                name="date"
                value={filters.date}
                onChange={debouncedHandleFilterChange}
                fullWidth
                InputLabelProps={{ shrink: true }}
                disabled={isLoading}
                aria-label="Filter by date"
                inputProps={{
                  max: moment().format("YYYY-MM-DD"),
                  min: moment().subtract(30, "days").format("YYYY-MM-DD"),
                  maxLength: 10,
                }}
                sx={{
                  "& .MuiInputBase-root": {
                    bgcolor: theme.palette.background.paper,
                  },
                }}
              />
            </Tooltip>
          </Grid>
          <Grid item xs={12} md={4}>
            <FormControl
              fullWidth
              disabled={isLoading || branches.length === 0}
            >
              <InputLabel id="branch-filter-label">Branch</InputLabel>
              <Select
                labelId="branch-filter-label"
                name="branch"
                value={filters.branch}
                onChange={debouncedHandleFilterChange}
                label="Branch"
                aria-label="Filter by branch"
                sx={{ bgcolor: theme.palette.background.paper }}
                disabled={
                  user?.role !== "SYSTEM_ADMIN" && user?.structureUnit?._id
                }
              >
                <MenuItem value="">All Branches</MenuItem>
                {branches.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name} (Grade: {b.grade})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={4}>
            <FormControl fullWidth disabled={isLoading}>
              <InputLabel id="grade-filter-label">Grade</InputLabel>
              <Select
                labelId="grade-filter-label"
                name="grade"
                value={filters.grade}
                onChange={debouncedHandleFilterChange}
                label="Grade"
                aria-label="Filter by grade"
                sx={{ bgcolor: theme.palette.background.paper }}
              >
                <MenuItem value="">All Grades</MenuItem>
                <MenuItem value="A">A</MenuItem>
                <MenuItem value="B">B</MenuItem>
                <MenuItem value="C">C</MenuItem>
                <MenuItem value="N/A">N/A</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="outlined"
              color="secondary"
              onClick={() => {
                setFilters({
                  date: moment().format("YYYY-MM-DD"),
                  branch:
                    user?.role === "SYSTEM_ADMIN"
                      ? ""
                      : user?.structureUnit?._id || "",
                  grade: "",
                });
                setPaginationModel((prev) => ({ ...prev, page: 0 }));
                logger.info("Filters cleared", {
                  timestamp: new Date().toISOString(),
                });
              }}
              disabled={isLoading}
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

        <StyledPaper sx={{ p: 2, mb: 3 }}>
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

          {viewMode === "chart" && (
            <Grid container spacing={3}>
              {reports.map((report) => (
                <Grid item xs={12} md={6} key={report.id}>
                  <StyledPaper sx={{ p: 2 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        fontWeight: 600,
                        color: theme.palette.text.primary,
                      }}
                    >
                      {report.branchName}
                      {isSampleData ? " (Sample)" : ""}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ color: theme.palette.text.secondary, mb: 2 }}
                    >
                      Date:{" "}
                      {report.date
                        ? moment(report.date).format("YYYY-MM-DD")
                        : "N/A"}
                    </Typography>
                    <Box sx={{ height: 200, mb: 2 }}>
                      <Bar
                        data={getReportChartData(report)}
                        options={chartOptions}
                      />
                    </Box>
                  </StyledPaper>
                </Grid>
              ))}
            </Grid>
          )}

          {viewMode === "table" && (
            <Box sx={{ textAlign: "right", mb: 2 }}>
              <Tooltip title="Export reports to Excel">
                <Button
                  variant="outlined"
                  color="primary"
                  onClick={handleExportExcel}
                  startIcon={<Download />}
                  disabled={isLoading || reports.length === 0}
                  aria-label="Export reports to Excel"
                  sx={{ mr: 1, borderColor: theme.palette.primary.main }}
                >
                  Excel
                </Button>
              </Tooltip>
              <Tooltip title="Export reports to PDF">
                <Button
                  variant="outlined"
                  color="primary"
                  onClick={handleExportPDF}
                  startIcon={<Download />}
                  disabled={isLoading || reports.length === 0}
                  aria-label="Export reports to PDF"
                  sx={{ borderColor: theme.palette.primary.main }}
                >
                  PDF
                </Button>
              </Tooltip>
            </Box>
          )}

          {viewMode === "table" && (
            <StyledPaper
              sx={{ height: 400, width: "100%" }}
              elevation={3}
              role="region"
              aria-label="Reports Table"
            >
              <DataGrid
                rows={reports}
                columns={columns}
                getRowId={(row) => row.id}
                paginationMode="server"
                rowCount={total}
                paginationModel={paginationModel}
                pageSizeOptions={[5, 10, 25, 50, 100]}
                onPaginationModelChange={setPaginationModel}
                disableRowSelectionOnClick
                aria-label="Branch cash reports table"
                sx={{
                  border: "none",
                  "& .MuiDataGrid-cell": { color: theme.palette.text.primary },
                  "& .text-error-main": {
                    color: theme.palette.error.main,
                    fontWeight: "bold",
                  },
                }}
                loading={isLoading}
              />
            </StyledPaper>
          )}
        </StyledPaper>

        <Box sx={{ textAlign: "center", mt: 4 }}>
          <Button
            variant="contained"
            color="primary"
            onClick={() => navigate("/reports/submit")}
            disabled={
              !user?.permissions?.includes("submit_branch_cash_reports")
            }
            aria-label="Submit New Report"
            sx={{
              minWidth: 200,
              borderRadius: theme.shape.borderRadius,
              textTransform: "none",
            }}
          >
            Submit New Report
          </Button>
        </Box>
      </Box>
    </ThemeProvider>
  );
};

export default BranchCashReportList;
