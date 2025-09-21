import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  CircularProgress,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Tooltip,
  TableSortLabel,
  TablePagination,
} from "@mui/material";
import { styled } from "@mui/styles";
import { useAuth } from "../context/AuthContext.jsx";
import { useSnackbar } from "notistack";
import { useNavigate } from "react-router-dom";
import {
  getBranchCashReports,
  getStructureUnits,
  getBusinessUnits,
} from "../services/api.js";
import { debounce } from "lodash";

// Custom styles
const StyledTableContainer = styled(TableContainer)(({ theme }) => ({
  borderRadius: theme.shape.borderRadius,
  boxShadow: "0 6px 12px rgba(0,0,0,0.08)",
  transition: "all 0.3s ease",
}));

const StyledTableCell = styled(TableCell)(({ theme }) => ({
  fontWeight: 500,
  color: theme.palette.text.primary,
  "&:hover": {
    backgroundColor: theme.palette.action.hover,
  },
}));

const MyBranchCashReports = () => {
  const { user, loading: authLoading, logout, hasPermission } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [structureUnits, setStructureUnits] = useState([]);
  const [businessUnits, setBusinessUnits] = useState([]);
  const [filters, setFilters] = useState({
    structureUnit: "",
    businessUnit: "",
    date: "",
  });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState("desc");

  // Authorization check
  useEffect(() => {
    if (authLoading || !user) return;
    if (!user._id) {
      enqueueSnackbar("Authentication error. Please log in again.", {
        variant: "error",
      });
      logout();
      navigate("/login", { replace: true });
      return;
    }
    const allowedRoles = ["system_admin", "branch_auditor"];
    if (!allowedRoles.includes(user.role)) {
      enqueueSnackbar("You are not authorized to view branch cash reports.", {
        variant: "error",
      });
      navigate("/dashboard");
      return;
    }
    if (!hasPermission("view_branch_cash_reports")) {
      enqueueSnackbar("You lack permission to view branch cash reports.", {
        variant: "error",
      });
      navigate("/dashboard");
      return;
    }
    if (user.role === "branch_auditor") {
      if (!user.structureUnit?._id || !user.businessUnit?._id) {
        enqueueSnackbar(
          "User is not associated with a Structure Unit or Business Unit.",
          { variant: "error" }
        );
        logout();
        navigate("/login", { replace: true });
        return;
      }
      setFilters((prev) => ({
        ...prev,
        structureUnit: user.structureUnit._id,
        businessUnit: user.businessUnit._id,
      }));
      setStructureUnits([
        { id: user.structureUnit._id, name: user.structureUnit.name },
      ]);
      setBusinessUnits([
        {
          id: user.businessUnit._id,
          name: user.businessUnit.name,
          cashHoldingLimit: Number(user.businessUnit.cashHoldingLimit) || 0,
          grade: user.businessUnit.grade || "N/A",
        },
      ]);
    }
  }, [authLoading, user, enqueueSnackbar, navigate, logout, hasPermission]);

  // Fetch structure units for System Admin
  const fetchStructureUnits = useCallback(async () => {
    if (!user || user.role !== "system_admin") return;
    setIsLoading(true);
    try {
      const units = await getStructureUnits();
      setStructureUnits(units);
      if (units.length > 0 && !filters.structureUnit) {
        setFilters((prev) => ({ ...prev, structureUnit: units[0].id }));
      }
    } catch (error) {
      enqueueSnackbar(
        error.response?.status === 404
          ? "No structure units found."
          : error.message || "Failed to load structure units.",
        { variant: "error" }
      );
    } finally {
      setIsLoading(false);
    }
  }, [user, enqueueSnackbar, filters.structureUnit]);

  // Fetch business units
  const fetchBusinessUnits = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      let fetchedBusinessUnits = [];
      if (user.role === "system_admin") {
        fetchedBusinessUnits = await getBusinessUnits();
      } else if (user.role === "branch_auditor") {
        if (user.businessUnit) {
          fetchedBusinessUnits = [
            {
              _id: user.businessUnit._id,
              name: user.businessUnit.name,
              cashHoldingLimit: user.businessUnit.cashHoldingLimit || 0,
              grade: user.businessUnit.grade || "N/A",
            },
          ];
        }
      }
      const units = fetchedBusinessUnits.map((b) => ({
        id: b._id,
        name: b.name,
        cashHoldingLimit: Number(b.cashHoldingLimit) || 0,
        grade: b.grade || "N/A",
      }));
      setBusinessUnits(units);
      if (
        user.role === "system_admin" &&
        units.length > 0 &&
        !filters.businessUnit
      ) {
        setFilters((prev) => ({ ...prev, businessUnit: units[0].id }));
      }
    } catch (error) {
      enqueueSnackbar(
        error.response?.status === 404
          ? "No business units found."
          : error.message || "Failed to load business units.",
        { variant: "error" }
      );
    } finally {
      setIsLoading(false);
    }
  }, [user, enqueueSnackbar, filters.businessUnit]);

  // Fetch reports with debounce
  const fetchReports = useCallback(
    debounce(async () => {
      if (!filters.structureUnit || !filters.businessUnit) return;
      setIsLoading(true);
      try {
        const params = {
          businessUnitId: filters.businessUnit,
          date: filters.date || undefined,
        };
        const response = await getBranchCashReports(
          filters.structureUnit,
          params
        );
        if (!Array.isArray(response)) {
          setReports([]);
          enqueueSnackbar("Invalid report data received.", {
            variant: "warning",
          });
          return;
        }
        setReports(response);
      } catch (error) {
        enqueueSnackbar(
          error.response?.status === 404
            ? "No reports found."
            : error.message || "Failed to load reports.",
          { variant: "error" }
        );
        setReports([]);
      } finally {
        setIsLoading(false);
      }
    }, 500),
    [filters, enqueueSnackbar]
  );

  // Fetch initial data
  useEffect(() => {
    if (!authLoading && user) {
      fetchBusinessUnits();
      if (user.role === "system_admin") {
        fetchStructureUnits();
      }
    }
  }, [authLoading, user, fetchBusinessUnits, fetchStructureUnits]);

  // Fetch reports when filters change
  useEffect(() => {
    fetchReports();
  }, [filters, fetchReports]);

  // Handle filter changes
  const handleFilterChange = (e, field) => {
    setFilters((prev) => ({ ...prev, [field]: e.target.value }));
    setPage(0);
  };

  // Handle sorting
  const handleSort = (column) => {
    const isAsc = sortBy === column && sortOrder === "asc";
    setSortOrder(isAsc ? "desc" : "asc");
    setSortBy(column);
  };

  // Sort reports
  const sortedReports = [...reports].sort((a, b) => {
    const aValue =
      a[sortBy] ||
      a[sortBy === "businessUnit" ? "businessUnitName" : sortBy] ||
      0;
    const bValue =
      b[sortBy] ||
      b[sortBy === "businessUnit" ? "businessUnitName" : sortBy] ||
      0;
    if (sortBy === "date") {
      return sortOrder === "asc"
        ? new Date(aValue) - new Date(bValue)
        : new Date(bValue) - new Date(aValue);
    }
    if (typeof aValue === "string") {
      return sortOrder === "asc"
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }
    return sortOrder === "asc" ? aValue - bValue : bValue - aValue;
  });

  // Handle pagination
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Clear filters
  const handleClearFilters = () => {
    setFilters({
      structureUnit:
        user.role === "branch_auditor" ? user.structureUnit._id : "",
      businessUnit: user.role === "branch_auditor" ? user.businessUnit._id : "",
      date: "",
    });
    setPage(0);
  };

  if (authLoading || !user) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          bgcolor: "#F8FAFC",
        }}
      >
        <CircularProgress color="primary" />
        <Typography sx={{ ml: 2, fontWeight: 500, color: "#1E293B" }}>
          Loading...
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        maxWidth: 1280,
        mx: "auto",
        p: { xs: 3, sm: 4, md: 5 },
        bgcolor: "#F8FAFC",
        borderRadius: 3,
        boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
      }}
    >
      <Typography
        variant="h4"
        sx={{
          mb: 5,
          textAlign: "center",
          fontWeight: 700,
          color: "#003087",
        }}
      >
        My Branch Cash Reports
      </Typography>
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {user.role === "system_admin" && (
          <Grid item xs={12} sm={4}>
            <FormControl fullWidth>
              <InputLabel id="structure-unit-label">Structure Unit</InputLabel>
              <Select
                labelId="structure-unit-label"
                value={filters.structureUnit}
                onChange={(e) => handleFilterChange(e, "structureUnit")}
                label="Structure Unit"
                aria-label="Structure Unit Filter"
                sx={{
                  borderRadius: 2,
                  bgcolor: "#FFFFFF",
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#E2E8F0",
                  },
                  "&:hover .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#3363B6",
                  },
                }}
              >
                <MenuItem value="">Select a structure unit</MenuItem>
                {structureUnits.map((unit) => (
                  <MenuItem key={unit.id} value={unit.id}>
                    {unit.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        )}
        <Grid item xs={12} sm={4}>
          <FormControl fullWidth>
            <InputLabel id="business-unit-label">Business Unit</InputLabel>
            <Select
              labelId="business-unit-label"
              value={filters.businessUnit}
              onChange={(e) => handleFilterChange(e, "businessUnit")}
              label="Business Unit"
              aria-label="Business Unit Filter"
              disabled={!filters.structureUnit}
              sx={{
                borderRadius: 2,
                bgcolor: "#FFFFFF",
                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#E2E8F0",
                },
                "&:hover .MuiOutlinedInput-notchedOutline": {
                  borderColor: "#3363B6",
                },
              }}
            >
              <MenuItem value="">Select a business unit</MenuItem>
              {businessUnits.map((unit) => (
                <MenuItem key={unit.id} value={unit.id}>
                  {unit.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={4}>
          <TextField
            label="Report Date"
            type="date"
            value={filters.date}
            onChange={(e) => handleFilterChange(e, "date")}
            fullWidth
            InputLabelProps={{ shrink: true }}
            inputProps={{
              max: new Date().toISOString().split("T")[0],
              "aria-label": "Date Filter",
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
                bgcolor: "#FFFFFF",
                "& fieldset": { borderColor: "#E2E8F0" },
                "&:hover fieldset": { borderColor: "#3363B6" },
                "&.Mui-focused fieldset": { borderColor: "#003087" },
              },
            }}
          />
        </Grid>
        <Grid item xs={12}>
          <Button
            variant="outlined"
            color="secondary"
            onClick={handleClearFilters}
            aria-label="Clear Filters"
            sx={{
              mt: 2,
              borderRadius: 2,
              textTransform: "none",
              fontWeight: 500,
            }}
          >
            Clear Filters
          </Button>
        </Grid>
      </Grid>
      {isLoading ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
          <CircularProgress color="primary" />
        </Box>
      ) : (
        <>
          <StyledTableContainer component={Paper}>
            <Table aria-label="Branch Cash Reports Table">
              <TableHead>
                <TableRow>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "date"}
                      direction={sortBy === "date" ? sortOrder : "asc"}
                      onClick={() => handleSort("date")}
                    >
                      Date
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "businessUnit"}
                      direction={sortBy === "businessUnit" ? sortOrder : "asc"}
                      onClick={() => handleSort("businessUnit")}
                    >
                      Business Unit
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "cashCollections.totalCashCollected"}
                      direction={
                        sortBy === "cashCollections.totalCashCollected"
                          ? sortOrder
                          : "asc"
                      }
                      onClick={() =>
                        handleSort("cashCollections.totalCashCollected")
                      }
                    >
                      Total Cash Collected (ETB)
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "cashDisbursements.totalCashDisbursed"}
                      direction={
                        sortBy === "cashDisbursements.totalCashDisbursed"
                          ? sortOrder
                          : "asc"
                      }
                      onClick={() =>
                        handleSort("cashDisbursements.totalCashDisbursed")
                      }
                    >
                      Total Cash Disbursed (ETB)
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "endOfDay.expectedCashBalance"}
                      direction={
                        sortBy === "endOfDay.expectedCashBalance"
                          ? sortOrder
                          : "asc"
                      }
                      onClick={() => handleSort("endOfDay.expectedCashBalance")}
                    >
                      Expected Cash Balance (ETB)
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "endOfDay.actualCashCounted"}
                      direction={
                        sortBy === "endOfDay.actualCashCounted"
                          ? sortOrder
                          : "asc"
                      }
                      onClick={() => handleSort("endOfDay.actualCashCounted")}
                    >
                      Actual Cash Counted (ETB)
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>
                    <TableSortLabel
                      active={sortBy === "endOfDay.variance"}
                      direction={
                        sortBy === "endOfDay.variance" ? sortOrder : "asc"
                      }
                      onClick={() => handleSort("endOfDay.variance")}
                    >
                      Variance (ETB)
                    </TableSortLabel>
                  </StyledTableCell>
                  <StyledTableCell>Actions</StyledTableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sortedReports.length === 0 ? (
                  <TableRow>
                    <StyledTableCell colSpan={8} align="center">
                      No reports found.
                    </StyledTableCell>
                  </TableRow>
                ) : (
                  sortedReports
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((report) => (
                      <TableRow key={report._id} hover>
                        <StyledTableCell>
                          {new Date(report.date).toLocaleDateString("en-ET")}
                        </StyledTableCell>
                        <StyledTableCell>
                          {report.businessUnitName || "N/A"}
                        </StyledTableCell>
                        <StyledTableCell>
                          {Number(
                            report.cashCollections?.totalCashCollected || 0
                          ).toLocaleString("en-ET", {
                            style: "currency",
                            currency: "ETB",
                          })}
                        </StyledTableCell>
                        <StyledTableCell>
                          {Number(
                            report.cashDisbursements?.totalCashDisbursed || 0
                          ).toLocaleString("en-ET", {
                            style: "currency",
                            currency: "ETB",
                          })}
                        </StyledTableCell>
                        <StyledTableCell>
                          {Number(
                            report.endOfDay?.expectedCashBalance || 0
                          ).toLocaleString("en-ET", {
                            style: "currency",
                            currency: "ETB",
                          })}
                        </StyledTableCell>
                        <StyledTableCell>
                          {Number(
                            report.endOfDay?.actualCashCounted || 0
                          ).toLocaleString("en-ET", {
                            style: "currency",
                            currency: "ETB",
                          })}
                        </StyledTableCell>
                        <StyledTableCell
                          sx={{
                            color:
                              Number(report.endOfDay?.variance || 0) !== 0
                                ? "#B91C1C"
                                : "#1E293B",
                          }}
                        >
                          {Number(
                            report.endOfDay?.variance || 0
                          ).toLocaleString("en-ET", {
                            style: "currency",
                            currency: "ETB",
                          })}
                        </StyledTableCell>
                        <StyledTableCell>
                          <Tooltip title="View Report Details" enterDelay={500}>
                            <Button
                              variant="text"
                              color="primary"
                              onClick={() =>
                                navigate(`/reports/view/${report._id}`)
                              }
                              aria-label={`View report ${report._id}`}
                            >
                              View
                            </Button>
                          </Tooltip>
                        </StyledTableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
          </StyledTableContainer>
          <TablePagination
            rowsPerPageOptions={[5, 10, 25]}
            component="div"
            count={sortedReports.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            sx={{ mt: 2 }}
          />
        </>
      )}
      <Box sx={{ textAlign: "center", mt: 4 }}>
        <Tooltip title="Go to submit a new branch cash report" enterDelay={500}>
          <Button
            variant="contained"
            color="primary"
            onClick={() => navigate("/reports/submit")}
            aria-label="Submit New Report"
            sx={{ minWidth: 200, borderRadius: 2, textTransform: "none" }}
          >
            Submit New Report
          </Button>
        </Tooltip>
      </Box>
    </Box>
  );
};

export default MyBranchCashReports;
